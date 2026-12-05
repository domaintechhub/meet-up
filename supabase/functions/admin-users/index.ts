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

  let allowOrigin = '';
  if (allowedList.length > 0) {
    if (allowedList.includes(requestOrigin)) {
      allowOrigin = requestOrigin;
    }
  } else if (/^https:\/\/.+/i.test(requestOrigin) || /^http:\/\/localhost(:\d+)?$/i.test(requestOrigin)) {
    allowOrigin = requestOrigin;
  }

  const headers: Record<string, string> = {
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Vary': 'Origin',
  };
  if (allowOrigin) {
    headers['Access-Control-Allow-Origin'] = allowOrigin;
  }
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

  // 2. Verify caller exists in public.admins using the service role key
  const adminCheckRes = await fetch(
    `${supabaseUrl}/rest/v1/admins?user_id=eq.${encodeURIComponent(callerId)}&select=user_id`,
    {
      method: 'GET',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
      },
    },
  );

  if (!adminCheckRes.ok) {
    return jsonResponse({ error: 'Failed to verify admin privileges.' }, 500, corsHeaders);
  }

  const adminRows = (await adminCheckRes.json()) as Array<{ user_id: string }>;
  if (!Array.isArray(adminRows) || adminRows.length === 0) {
    return jsonResponse({ error: 'Forbidden: admin access required.' }, 403, corsHeaders);
  }

  // 3. Parse and validate request payload
  let payload: AdminUserPayload;
  try {
    payload = (await req.json()) as AdminUserPayload;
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
      const errBody = await res.text();
      return jsonResponse({ error: errBody || 'Failed to ban user.' }, res.status, corsHeaders);
    }
    auditDetails = { ban_duration: banDuration };
  } else if (typedAction === 'unban') {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`, {
      method: 'PUT',
      headers: serviceHeaders,
      body: JSON.stringify({ ban_duration: 'none' }),
    });

    if (!res.ok) {
      const errBody = await res.text();
      return jsonResponse({ error: errBody || 'Failed to unban user.' }, res.status, corsHeaders);
    }
    auditDetails = { ban_duration: 'none' };
  } else if (typedAction === 'delete') {
    const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(targetUserId)}`, {
      method: 'DELETE',
      headers: serviceHeaders,
    });

    if (!res.ok) {
      const errBody = await res.text();
      return jsonResponse({ error: errBody || 'Failed to delete user.' }, res.status, corsHeaders);
    }
    auditDetails = { deleted: true };
  } else if (typedAction === 'reset_password') {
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
      body: JSON.stringify({ email: targetUser.email }),
    });

    if (!recoverRes.ok) {
      const errBody = await recoverRes.text();
      return jsonResponse(
        { error: errBody || 'Failed to send password reset email.' },
        recoverRes.status,
        corsHeaders,
      );
    }
    auditDetails = { email: targetUser.email, reset_sent: true };
  }

  // 5. Write audit log entry
  await fetch(`${supabaseUrl}/rest/v1/admin_audit_log`, {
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

  return jsonResponse({ ok: true, action: typedAction, targetUserId }, 200, corsHeaders);
});
