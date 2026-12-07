// Supabase Edge Function: admin-users
// Deploy with: supabase functions deploy admin-users
// Required secrets (set in Supabase Dashboard / CLI, NEVER in frontend .env):
//   SUPABASE_URL
//   SUPABASE_ANON_KEY
//   SUPABASE_SERVICE_ROLE_KEY
// Optional secret:
//   ADMIN_ALLOWED_ORIGIN (comma-separated list of allowed origins)

declare const Deno: {
  env: {
    get: (key: string) => string | undefined;
  };
  serve: (handler: (req: Request) => Response | Promise<Response>) => void;
};

type AdminUserAction = 'ban' | 'unban' | 'delete' | 'reset_password';

interface AdminUserPayload {
  action?: unknown;
  targetUserId?: unknown;
  banDuration?: unknown;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ALLOWED_BAN_DURATIONS = new Set(['24h', '168h', '720h', '876000h']);

function buildCorsHeaders(req: Request): Record<string, string> {
  const requestOrigin = req.headers.get('origin') || '';
  const configuredRaw = Deno.env.get('ADMIN_ALLOWED_ORIGIN') || '';
  const allowedList = configuredRaw
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);

  // Local development remains convenient; production must explicitly restrict
  // origins with ADMIN_ALLOWED_ORIGIN. Arbitrary HTTPS origins are not allowed.
  let allowOrigin = '';
  if (allowedList.length > 0) {
    if (allowedList.includes(requestOrigin)) allowOrigin = requestOrigin;
  } else if (/^http:\/\/localhost(:\d+)?$/i.test(requestOrigin)) {
    allowOrigin = requestOrigin;
  }

  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  };
  if (allowOrigin) headers['Access-Control-Allow-Origin'] = allowOrigin;
  return headers;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Record<string, string>,
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...corsHeaders,
      'Content-Type': 'application/json',
    },
  });
}

async function claimAdminRateLimit(
  supabaseUrl: string,
  serviceRoleKey: string,
  adminId: string,
  action: string,
  limit: number,
  windowSeconds = 3600,
): Promise<boolean> {
  const res = await fetch(`${supabaseUrl}/rest/v1/rpc/claim_admin_action`, {
    method: 'POST',
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      p_admin_id: adminId,
      p_action: action,
      p_limit: limit,
      p_window_seconds: windowSeconds,
    }),
  });
  if (!res.ok) return false;
  return (await res.json().catch(() => false)) === true;
}

async function targetIsLastRemainingAdmin(
  supabaseUrl: string,
  serviceRoleKey: string,
  targetUserId: string,
): Promise<boolean> {
  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
  };
  const targetRes = await fetch(
    `${supabaseUrl}/rest/v1/admins?user_id=eq.${encodeURIComponent(targetUserId)}&select=user_id&limit=1`,
    { headers },
  );
  if (!targetRes.ok) return true;
  const targetRows = (await targetRes.json()) as Array<{ user_id: string }>;
  if (!Array.isArray(targetRows) || targetRows.length === 0) return false;

  const countRes = await fetch(`${supabaseUrl}/rest/v1/admins?select=user_id`, { headers });
  if (!countRes.ok) return true;
  const rows = (await countRes.json()) as Array<{ user_id: string }>;
  return !Array.isArray(rows) || rows.length <= 1;
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed' }, 405, corsHeaders);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL')?.replace(/\/+$/, '');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');

  if (!supabaseUrl || !supabaseAnonKey || !serviceRoleKey) {
    return jsonResponse({ error: 'Server configuration incomplete.' }, 500, corsHeaders);
  }

  const authHeader = req.headers.get('authorization') || '';
  const bearerMatch = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!bearerMatch) {
    return jsonResponse({ error: 'Missing bearer token.' }, 401, corsHeaders);
  }
  const userJwt = bearerMatch[1].trim();

  // 1. Verify caller identity via Supabase Auth
  const callerRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    method: 'GET',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${userJwt}`,
    },
  });

  if (!callerRes.ok) {
    return jsonResponse({ error: 'Invalid or expired session.' }, 401, corsHeaders);
  }

  const callerData = (await callerRes.json()) as { id?: string; email?: string };
  const callerId = typeof callerData.id === 'string' ? callerData.id : '';
  if (!UUID_REGEX.test(callerId)) {
    return jsonResponse({ error: 'Unable to verify caller identity.' }, 401, corsHeaders);
  }

  // 2. Verify admin with `public.is_admin()` using the caller's JWT, not a
  // client claim. The database re-checks `public.admins`, not request payload.
  const adminCheckRes = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
    method: 'POST',
    headers: {
      apikey: supabaseAnonKey,
      Authorization: `Bearer ${userJwt}`,
      'Content-Type': 'application/json',
    },
    body: '{}',
  });

  if (!adminCheckRes.ok) {
    return jsonResponse({ error: 'Failed to verify admin privileges.' }, 500, corsHeaders);
  }

  const isAdmin = (await adminCheckRes.json()) as unknown;
  if (isAdmin !== true) {
    return jsonResponse({ error: 'Forbidden: admin access required.' }, 403, corsHeaders);
  }

  // 3. Parse and validate request payload
  const contentLength = Number(req.headers.get('content-length') || '0');
  if (Number.isFinite(contentLength) && contentLength > 8192) {
    return jsonResponse({ error: 'Request body too large.' }, 413, corsHeaders);
  }

  let payload: AdminUserPayload;
  try {
    const rawBody = await req.text();
    if (rawBody.length > 8192) return jsonResponse({ error: 'Request body too large.' }, 413, corsHeaders);
    payload = JSON.parse(rawBody || '{}') as AdminUserPayload;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400, corsHeaders);
  }

  const action = payload.action;
  const targetUserId = typeof payload.targetUserId === 'string' ? payload.targetUserId.trim() : '';

  if (
    action !== 'ban' &&
    action !== 'unban' &&
    action !== 'delete' &&
    action !== 'reset_password'
  ) {
    return jsonResponse({ error: 'Unsupported action.' }, 400, corsHeaders);
  }

  if (!UUID_REGEX.test(targetUserId)) {
    return jsonResponse({ error: 'Invalid targetUserId.' }, 400, corsHeaders);
  }

  if (targetUserId === callerId && (action === 'ban' || action === 'delete')) {
    return jsonResponse(
      { error: 'Admins cannot ban or delete their own account.' },
      400,
      corsHeaders,
    );
  }

  if ((action === 'ban' || action === 'delete') && await targetIsLastRemainingAdmin(supabaseUrl, serviceRoleKey, targetUserId)) {
    return jsonResponse({ error: 'Cannot remove or disable the last remaining admin.' }, 400, corsHeaders);
  }

  if (action === 'ban' && !(await claimAdminRateLimit(supabaseUrl, serviceRoleKey, callerId, 'ban_user', 5))) {
    return jsonResponse({ error: 'Admin action rate limit reached. Try again later.' }, 429, corsHeaders);
  }
  if (action === 'reset_password' && !(await claimAdminRateLimit(supabaseUrl, serviceRoleKey, callerId, 'reset_password', 5))) {
    return jsonResponse({ error: 'Admin action rate limit reached. Try again later.' }, 429, corsHeaders);
  }

  const typedAction: AdminUserAction = action;
  const serviceHeaders = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    'Content-Type': 'application/json',
  };

  let auditDetails: Record<string, unknown> = {};

  // 4. Execute privileged auth admin operation
  if (typedAction === 'ban') {
    const rawDuration = typeof payload.banDuration === 'string' ? payload.banDuration : '876000h';
    const banDuration = ALLOWED_BAN_DURATIONS.has(rawDuration) ? rawDuration : '876000h';

    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`, {
      method: 'PUT',
      headers: serviceHeaders,
      body: JSON.stringify({ ban_duration: banDuration }),
    });

    if (!res.ok) {
      return jsonResponse({ error: 'Failed to ban user.' }, 502, corsHeaders);
    }
    auditDetails = { ban_duration: banDuration };
  } else if (typedAction === 'unban') {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`, {
      method: 'PUT',
      headers: serviceHeaders,
      body: JSON.stringify({ ban_duration: 'none' }),
    });

    if (!res.ok) {
      return jsonResponse({ error: 'Failed to unban user.' }, 502, corsHeaders);
    }
    auditDetails = { ban_duration: 'none' };
  } else if (typedAction === 'delete') {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`, {
      method: 'DELETE',
      headers: serviceHeaders,
    });

    if (!res.ok) {
      return jsonResponse({ error: 'Failed to delete user.' }, 502, corsHeaders);
    }
    auditDetails = { deleted: true };
  } else if (typedAction === 'reset_password') {
    const siteUrl = (Deno.env.get('SITE_URL') || '').replace(/\/+$/, '');
    const userRes = await fetch(
      `${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`,
      {
        method: 'GET',
        headers: serviceHeaders,
      },
    );

    if (!userRes.ok) {
      return jsonResponse({ error: 'Target user not found.' }, 404, corsHeaders);
    }

    const targetUser = (await userRes.json()) as { email?: string };
    if (!targetUser.email) {
      return jsonResponse({ error: 'Target user has no email address.' }, 400, corsHeaders);
    }

    const recoverRes = await fetch(`${supabaseUrl}/auth/v1/recover`, {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        email: targetUser.email,
        ...(siteUrl ? { redirect_to: `${siteUrl}/login?mode=recovery` } : {}),
      }),
    });

    if (!recoverRes.ok) {
      return jsonResponse({ error: 'Failed to send password reset email.' }, 502, corsHeaders);
    }
    auditDetails = { reset_sent: true };
  }

  // 5. Write + verify audit log entry. Postgres-admin table actions use
  // migration-017 atomic triggers; this auth.users operation is audited here.
  // (Supabase Auth admin API cannot join Postgres trigger transactions.)
  const auditRes = await fetch(`${supabaseUrl}/rest/v1/admin_audit_log`, {
    method: 'POST',
    headers: {
      ...serviceHeaders,
      Prefer: 'return=minimal',
    },
    body: JSON.stringify({
      admin_id: callerId,
      action: `${typedAction}_user`,
      table_name: 'auth.users',
      row_id: targetUserId,
      details: auditDetails,
    }),
  });

  if (!auditRes.ok) {
    return jsonResponse({ error: 'Privileged action completed but audit log insertion failed.' }, 502, corsHeaders);
  }

  return jsonResponse({ ok: true, action: typedAction, targetUserId }, 200, corsHeaders);
});
