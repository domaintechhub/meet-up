// ============================================================================
// ThirdPlace Kenya: Retention Weekly / Daily Digest Edge Function (I14)
// Supports:
//   1. Scheduled Cron / Server POST with `x-cron-secret: <DIGEST_CRON_SECRET>`
//      or `Authorization: Bearer <SUPABASE_SERVICE_ROLE_KEY>`
//   2. Authenticated Admin POST to send batch digests respecting user prefs & EAT quiet hours
//   3. Authenticated User POST `{ selfOnly: true }` to trigger their own digest preview
//
// Required Edge Function secrets (via `supabase secrets set`):
//   SUPABASE_URL
//   SUPABASE_ANON_KEY
//   SUPABASE_SERVICE_ROLE_KEY
//   RESEND_API_KEY         (optional; skips email send if unset, still records in-app digest)
//   NOTIFY_FROM_EMAIL      (optional, e.g. "ThirdPlace Kenya <no-reply@thirdplace.ke>")
//   SITE_URL               (optional, e.g. "https://thirdplace.ke")
//   DIGEST_CRON_SECRET     (required for scheduled cron callers)
// ============================================================================

interface NotificationPrefsRow {
  user_id: string;
  in_app_enabled: boolean;
  email_enabled: boolean;
  digest_frequency: 'weekly' | 'daily' | 'off';
  quiet_hours_start: number;
  quiet_hours_end: number;
}

interface FollowRow {
  follower_user_id: string;
  target_type: 'neighborhood' | 'host';
  target_value: string;
}

interface NeighborDigestRow {
  id: string;
  name: string;
  neighborhood: string;
  default_spot: string;
  next_time: string;
}

interface TableDigestRow {
  id: string;
  place_name: string;
  title: string;
  city: string;
  area: string;
  host_name: string;
  schedule: string;
}

function getCorsHeaders(): Record<string, string> {
  const siteUrl = (Deno.env.get('SITE_URL') || '').replace(/\/+$/, '');
  return {
    ...(siteUrl ? { 'Access-Control-Allow-Origin': siteUrl } : {}),
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
  });
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function getNairobiHour(now = new Date()): number {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Africa/Nairobi',
    hour: '2-digit',
    hour12: false,
  }).formatToParts(now);
  const hourStr = parts.find((p) => p.type === 'hour')?.value ?? '12';
  const parsed = Number.parseInt(hourStr, 10);
  return Number.isFinite(parsed) ? parsed % 24 : 12;
}

function isWithinQuietHours(startHour: number, endHour: number, currentHour: number): boolean {
  if (startHour === endHour) return false;
  if (startHour < endHour) {
    return currentHour >= startHour && currentHour < endHour;
  }
  return currentHour >= startHour || currentHour < endHour;
}

async function fetchJson<T>(url: string, serviceRoleKey: string): Promise<T> {
  const res = await fetch(url, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!res.ok) {
    throw new Error(`Supabase REST request failed (${res.status})`);
  }
  return (await res.json()) as T;
}

async function fetchAuthUserEmail(
  supabaseUrl: string,
  serviceRoleKey: string,
  userId: string,
): Promise<string | null> {
  const res = await fetch(`${supabaseUrl}/auth/v1/admin/users/${encodeURIComponent(userId)}`, {
    headers: {
      apikey: serviceRoleKey,
      Authorization: `Bearer ${serviceRoleKey}`,
    },
  });
  if (!res.ok) return null;
  const user = (await res.json()) as { email?: string };
  return user.email ?? null;
}

async function sendResendEmail(params: {
  apiKey: string;
  from: string;
  to: string;
  subject: string;
  html: string;
  text: string;
}): Promise<boolean> {
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${params.apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from: params.from,
      to: [params.to],
      subject: params.subject,
      html: params.html,
      text: params.text,
    }),
  });
  return res.ok;
}

Deno.serve(async (req: Request): Promise<Response> => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders() });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const cronSecret = Deno.env.get('DIGEST_CRON_SECRET') ?? '';
  const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail = Deno.env.get('NOTIFY_FROM_EMAIL') || '';
  const siteUrl = (Deno.env.get('SITE_URL') || '').replace(/\/+$/, '');

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Supabase environment variables are not configured.' }, 500);
  }
  if (resendApiKey && (!fromEmail || !siteUrl)) {
    return jsonResponse({ error: 'NOTIFY_FROM_EMAIL and SITE_URL are required for email digest.' }, 500);
  }

  let body: Record<string, unknown> = {};
  try {
    const raw = await req.text();
    if (raw.length > 8192) return jsonResponse({ error: 'Request body too large.' }, 413);
    if (raw.trim()) {
      const parsed = JSON.parse(raw) as unknown;
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
      }
      body = parsed as Record<string, unknown>;
    }
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  const authHeader = req.headers.get('Authorization') ?? '';
  const providedCronSecret = req.headers.get('x-cron-secret') ?? '';
  const bearerToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  let isBatchAuthorized = false;
  let singleUserId: string | null = null;

  if (cronSecret && providedCronSecret === cronSecret) {
    isBatchAuthorized = true;
  } else if (bearerToken && bearerToken === serviceRoleKey) {
    isBatchAuthorized = true;
  } else if (bearerToken && supabaseAnonKey) {
    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${bearerToken}`,
      },
    });
    if (!userRes.ok) {
      return jsonResponse({ error: 'Invalid or expired session.' }, 401);
    }
    const caller = (await userRes.json()) as { id?: string };
    if (!caller.id) {
      return jsonResponse({ error: 'Unauthorized.' }, 401);
    }

    const adminCheckRes = await fetch(`${supabaseUrl}/rest/v1/rpc/is_admin`, {
      method: 'POST',
      headers: {
        apikey: supabaseAnonKey,
        Authorization: `Bearer ${bearerToken}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    });
    const isAdmin = adminCheckRes.ok ? Boolean(await adminCheckRes.json()) : false;
    if (isAdmin && body.selfOnly !== true) {
      isBatchAuthorized = true;
    } else {
      singleUserId = caller.id;
    }
  } else {
    return jsonResponse({ error: 'Missing authorization.' }, 401);
  }

  // First expire any stale 12h waitlist holds cleanly if running batch
  if (isBatchAuthorized) {
    await fetch(`${supabaseUrl}/rest/v1/rpc/expire_waitlist_holds`, {
      method: 'POST',
      headers: {
        apikey: serviceRoleKey,
        Authorization: `Bearer ${serviceRoleKey}`,
        'Content-Type': 'application/json',
      },
      body: '{}',
    }).catch(() => {});
  }

  const prefsUrl = singleUserId
    ? `${supabaseUrl}/rest/v1/notification_preferences?user_id=eq.${encodeURIComponent(singleUserId)}&select=user_id,in_app_enabled,email_enabled,digest_frequency,quiet_hours_start,quiet_hours_end`
    : `${supabaseUrl}/rest/v1/notification_preferences?digest_frequency=neq.off&select=user_id,in_app_enabled,email_enabled,digest_frequency,quiet_hours_start,quiet_hours_end&limit=500`;

  const [prefsRows, followsRows, recentNeighbors, upcomingTables] = await Promise.all([
    fetchJson<NotificationPrefsRow[]>(prefsUrl, serviceRoleKey),
    fetchJson<FollowRow[]>(
      singleUserId
        ? `${supabaseUrl}/rest/v1/follows?follower_user_id=eq.${encodeURIComponent(singleUserId)}&select=follower_user_id,target_type,target_value`
        : `${supabaseUrl}/rest/v1/follows?select=follower_user_id,target_type,target_value&limit=2000`,
      serviceRoleKey,
    ),
    fetchJson<NeighborDigestRow[]>(
      `${supabaseUrl}/rest/v1/neighbors?status=eq.active&select=id,name,neighborhood,default_spot,next_time&order=created_at.desc&limit=40`,
      serviceRoleKey,
    ),
    fetchJson<TableDigestRow[]>(
      `${supabaseUrl}/rest/v1/open_tables?status=eq.open&select=id,place_name,title,city,area,host_name,schedule&order=created_at.desc&limit=40`,
      serviceRoleKey,
    ),
  ]);

  const currentEatHour = getNairobiHour();
  let emailsSent = 0;
  let inAppCreated = 0;
  let skippedQuietHours = 0;

  const targetPrefs: NotificationPrefsRow[] =
    prefsRows.length > 0
      ? prefsRows
      : singleUserId
        ? [
            {
              user_id: singleUserId,
              in_app_enabled: true,
              email_enabled: true,
              digest_frequency: 'weekly',
              quiet_hours_start: 22,
              quiet_hours_end: 7,
            },
          ]
        : [];

  for (const pref of targetPrefs) {
    if (pref.digest_frequency === 'off') continue;

    const userFollows = followsRows.filter((f) => f.follower_user_id === pref.user_id);
    const followedHoods = new Set(
      userFollows.filter((f) => f.target_type === 'neighborhood').map((f) => f.target_value.toLowerCase()),
    );
    const followedHosts = new Set(
      userFollows.filter((f) => f.target_type === 'host').map((f) => f.target_value.toLowerCase()),
    );

    const matchedNeighbors = recentNeighbors
      .filter((n) => {
        if (followedHoods.size === 0 && followedHosts.size === 0) return true;
        return (
          followedHoods.has(n.neighborhood.toLowerCase()) ||
          Array.from(followedHoods).some((h) => n.neighborhood.toLowerCase().includes(h)) ||
          followedHosts.has(n.name.toLowerCase())
        );
      })
      .slice(0, 3);

    const matchedTables = upcomingTables
      .filter((t) => {
        if (followedHoods.size === 0 && followedHosts.size === 0) return true;
        return (
          followedHoods.has(t.area.toLowerCase()) ||
          followedHoods.has(t.city.toLowerCase()) ||
          followedHosts.has(t.host_name.toLowerCase())
        );
      })
      .slice(0, 3);

    if (matchedNeighbors.length === 0 && matchedTables.length === 0) continue;

    const summaryLine = `${matchedNeighbors.length} neighbor${matchedNeighbors.length === 1 ? '' : 's'} & ${matchedTables.length} open table${matchedTables.length === 1 ? '' : 's'} to check out this week.`;

    if (pref.in_app_enabled) {
      const notifRes = await fetch(`${supabaseUrl}/rest/v1/notifications`, {
        method: 'POST',
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          id: `notif-digest-${pref.user_id.slice(0, 8)}-${Date.now()}`,
          user_id: pref.user_id,
          kind: 'digest',
          title: 'Your ThirdPlace neighborhood roundup',
          body: summaryLine,
          link_url: '/browse',
          metadata: {
            frequency: pref.digest_frequency,
            neighbors: matchedNeighbors.map((n) => n.id),
            tables: matchedTables.map((t) => t.id),
          },
        }),
      });
      if (notifRes.ok) inAppCreated += 1;
    }

    if (pref.email_enabled && resendApiKey) {
      if (isWithinQuietHours(pref.quiet_hours_start, pref.quiet_hours_end, currentEatHour)) {
        skippedQuietHours += 1;
        continue;
      }
      const email = await fetchAuthUserEmail(supabaseUrl, serviceRoleKey, pref.user_id);
      if (!email) continue;

      const htmlItems = [
        ...matchedNeighbors.map(
          (n) =>
            `<li><strong>${escapeHtml(n.name)}</strong> (${escapeHtml(n.neighborhood)}) — ${escapeHtml(n.next_time)} at ${escapeHtml(n.default_spot)}</li>`,
        ),
        ...matchedTables.map(
          (t) =>
            `<li><strong>${escapeHtml(t.place_name)}</strong> (${escapeHtml(t.area)}, ${escapeHtml(t.city)}) — ${escapeHtml(t.schedule)}</li>`,
        ),
      ].join('');

      const sent = await sendResendEmail({
        apiKey: resendApiKey,
        from: fromEmail,
        to: email,
        subject: 'Your ThirdPlace Kenya neighborhood roundup',
        html: `
          <div style="font-family: system-ui, sans-serif; color: #172119; max-width: 560px; line-height: 1.5;">
            <h2>This week around your neighborhoods</h2>
            <p>${escapeHtml(summaryLine)}</p>
            <ul>${htmlItems}</ul>
            <p><a href="${siteUrl}/browse" style="display:inline-block;padding:10px 18px;background:#16361D;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Browse meetups</a></p>
            <p style="font-size:12px;color:#5A675D;">Manage digest frequency or quiet hours in <a href="${siteUrl}/settings">Settings</a>.</p>
          </div>
        `,
        text: `${summaryLine}\n\nBrowse meetups: ${siteUrl}/browse\nManage notification settings: ${siteUrl}/settings`,
      });
      if (sent) emailsSent += 1;
    }
  }

  return jsonResponse({
    ok: true,
    processed: targetPrefs.length,
    inAppCreated,
    emailsSent,
    skippedQuietHours,
    nairobiHour: currentEatHour,
  });
});
