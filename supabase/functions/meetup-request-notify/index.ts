// ============================================================================
// ThirdPlace Kenya: Meetup Request Email Notification Edge Function
// Supports:
//   1. Authenticated client POST { requestId, event: 'created' | 'accepted' | 'declined' | 'card_removed' }
//   2. Supabase Database Webhook POST on public.meetup_requests INSERT / UPDATE
//      (verified with x-webhook-secret == WEBHOOK_SECRET)
//
// Required Edge Function secrets (via `supabase secrets set`):
//   SUPABASE_URL
//   SUPABASE_ANON_KEY
//   SUPABASE_SERVICE_ROLE_KEY
//   RESEND_API_KEY
//   NOTIFY_FROM_EMAIL (e.g. "ThirdPlace Kenya <notifications@yourdomain.com>")
//   SITE_URL          (optional, e.g. "https://thirdplace.ke")
//   WEBHOOK_SECRET    (optional, for Database Webhook verification)
// ============================================================================

const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-webhook-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

interface MeetupRequestRow {
  id: string;
  user_id: string;
  recipient_user_id: string;
  person_id: string;
  person_name: string;
  neighborhood: string;
  spot: string;
  slot_label: string;
  note: string;
  status: 'pending' | 'accepted' | 'declined' | 'cancelled';
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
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
    return new Response('ok', { headers: corsHeaders });
  }
  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL') ?? '';
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? '';
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
  const resendApiKey = Deno.env.get('RESEND_API_KEY') ?? '';
  const fromEmail = Deno.env.get('NOTIFY_FROM_EMAIL') || 'ThirdPlace Kenya <no-reply@thirdplace.ke>';
  const siteUrl = (Deno.env.get('SITE_URL') || 'https://thirdplace.ke').replace(/\/+$/, '');
  const webhookSecret = Deno.env.get('WEBHOOK_SECRET') ?? '';

  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse({ error: 'Supabase environment variables are not configured.' }, 500);
  }

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON payload.' }, 400);
  }

  let requestRow: MeetupRequestRow | null = null;
  let eventType: 'created' | 'accepted' | 'declined' | 'card_removed' | null = null;

  // Path A: Database Webhook payload
  const providedWebhookSecret = req.headers.get('x-webhook-secret') ?? '';
  if (body.table === 'meetup_requests' && (body.type === 'INSERT' || body.type === 'UPDATE')) {
    if (webhookSecret && providedWebhookSecret !== webhookSecret) {
      return jsonResponse({ error: 'Invalid webhook secret.' }, 401);
    }
    const record = body.record as MeetupRequestRow | undefined;
    const oldRecord = body.old_record as MeetupRequestRow | undefined;
    if (!record) {
      return jsonResponse({ ok: true, skipped: 'Missing record.' });
    }
    requestRow = record;
    if (body.type === 'INSERT' && record.status === 'pending') {
      eventType = 'created';
    } else if (
      body.type === 'UPDATE' &&
      oldRecord?.status === 'pending' &&
      (record.status === 'accepted' || record.status === 'declined')
    ) {
      eventType = record.status;
    } else {
      return jsonResponse({ ok: true, skipped: 'No email event for this transition.' });
    }
  } else {
    // Path B: Authenticated client invocation
    const authHeader = req.headers.get('Authorization') ?? '';
    if (!authHeader.startsWith('Bearer ') || !supabaseAnonKey) {
      return jsonResponse({ error: 'Missing Authorization header.' }, 401);
    }

    const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseAnonKey,
        Authorization: authHeader,
      },
    });
    if (!userRes.ok) {
      return jsonResponse({ error: 'Invalid or expired session.' }, 401);
    }
    const caller = (await userRes.json()) as { id?: string };
    if (!caller.id) {
      return jsonResponse({ error: 'User not found.' }, 401);
    }

    const requestId = typeof body.requestId === 'string' ? body.requestId.trim() : '';
    const requestedEvent = body.event;
    if (
      !requestId ||
      (requestedEvent !== 'created' &&
        requestedEvent !== 'accepted' &&
        requestedEvent !== 'declined' &&
        requestedEvent !== 'card_removed')
    ) {
      return jsonResponse({ error: 'Invalid requestId or event.' }, 400);
    }

    const rowRes = await fetch(
      `${supabaseUrl}/rest/v1/meetup_requests?id=eq.${encodeURIComponent(requestId)}&select=id,user_id,recipient_user_id,person_id,person_name,neighborhood,spot,slot_label,note,status`,
      {
        headers: {
          apikey: serviceRoleKey,
          Authorization: `Bearer ${serviceRoleKey}`,
        },
      },
    );
    if (!rowRes.ok) {
      return jsonResponse({ error: 'Could not look up meetup request.' }, 502);
    }
    const rows = (await rowRes.json()) as MeetupRequestRow[];
    requestRow = rows[0] ?? null;
    if (!requestRow) {
      return jsonResponse({ error: 'Meetup request not found.' }, 404);
    }

    if (requestedEvent === 'created' && requestRow.user_id !== caller.id) {
      return jsonResponse({ error: 'Forbidden.' }, 403);
    }
    if (
      (requestedEvent === 'accepted' ||
        requestedEvent === 'declined' ||
        requestedEvent === 'card_removed') &&
      requestRow.recipient_user_id !== caller.id
    ) {
      return jsonResponse({ error: 'Forbidden.' }, 403);
    }
    eventType = requestedEvent;
  }

  if (!resendApiKey) {
    return jsonResponse({ ok: true, skipped: 'RESEND_API_KEY not configured.' });
  }

  const targetUserId =
    eventType === 'created' ? requestRow.recipient_user_id : requestRow.user_id;
  const recipientEmail = await fetchAuthUserEmail(supabaseUrl, serviceRoleKey, targetUserId);
  if (!recipientEmail) {
    return jsonResponse({ ok: true, skipped: 'Recipient has no email on file.' });
  }

  const activityUrl = `${siteUrl}/me`;
  const spotEsc = escapeHtml(requestRow.spot);
  const hoodEsc = escapeHtml(requestRow.neighborhood);
  const slotEsc = escapeHtml(requestRow.slot_label);
  const noteEsc = escapeHtml(requestRow.note);
  const personNameEsc = escapeHtml(requestRow.person_name);

  let subject = '';
  let text = '';
  let html = '';

  if (eventType === 'created') {
    subject = `New meetup request for ${requestRow.spot} (${requestRow.slot_label})`;
    text = [
      `Jambo! A neighbor in ${requestRow.neighborhood} sent you a meetup request on ThirdPlace Kenya.`,
      ``,
      `Spot: ${requestRow.spot}`,
      `Time: ${requestRow.slot_label}`,
      `Intro note: "${requestRow.note}"`,
      ``,
      `Open your Incoming Requests to accept or decline: ${activityUrl}`,
    ].join('\n');
    html = `
      <div style="font-family: system-ui, sans-serif; color: #172119; max-width: 560px; line-height: 1.5;">
        <h2 style="margin-bottom: 8px;">New meetup request on ThirdPlace Kenya</h2>
        <p>A neighbor in <strong>${hoodEsc}</strong> invited you to meet up.</p>
        <div style="background: #F7F6F2; border: 1px solid #DDD8CE; border-radius: 10px; padding: 14px; margin: 16px 0;">
          <p style="margin: 0 0 6px;"><strong>Spot:</strong> ${spotEsc}</p>
          <p style="margin: 0 0 6px;"><strong>Time:</strong> ${slotEsc}</p>
          <p style="margin: 0;"><strong>Intro note:</strong> &ldquo;${noteEsc}&rdquo;</p>
        </div>
        <p>Your contact details stay private unless you choose to accept.</p>
        <p><a href="${activityUrl}" style="display:inline-block;padding:10px 18px;background:#16361D;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Review request</a></p>
      </div>
    `;
  } else if (eventType === 'accepted') {
    subject = `${requestRow.person_name} accepted your meetup request!`;
    text = [
      `Good news! ${requestRow.person_name} accepted your meetup request for ${requestRow.spot} (${requestRow.slot_label}).`,
      ``,
      `Visit ThirdPlace to see their shared contact info and add the hangout to your calendar: ${activityUrl}`,
    ].join('\n');
    html = `
      <div style="font-family: system-ui, sans-serif; color: #172119; max-width: 560px; line-height: 1.5;">
        <h2 style="margin-bottom: 8px;">${personNameEsc} accepted your meetup request</h2>
        <p>You&rsquo;re on for <strong>${spotEsc}</strong> (${slotEsc}) in ${hoodEsc}.</p>
        <p>Open their profile or My Activity to view their shared contact details and add it to your calendar.</p>
        <p><a href="${activityUrl}" style="display:inline-block;padding:10px 18px;background:#16361D;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Open My Activity</a></p>
      </div>
    `;
  } else if (eventType === 'card_removed') {
    subject = `Update on your meetup request with ${requestRow.person_name}`;
    text = [
      `Jambo! ${requestRow.person_name} removed their neighbor card on ThirdPlace Kenya.`,
      ``,
      `Your meetup request for ${requestRow.spot} (${requestRow.slot_label}) has been cancelled, and any shared contact details have been cleared.`,
      ``,
      `Browse other neighbors free near you: ${siteUrl}/browse`,
    ].join('\n');
    html = `
      <div style="font-family: system-ui, sans-serif; color: #172119; max-width: 560px; line-height: 1.5;">
        <h2 style="margin-bottom: 8px;">Meetup card removed</h2>
        <p>${personNameEsc} removed their neighbor card on ThirdPlace Kenya, so your meetup request for <strong>${spotEsc}</strong> (${slotEsc}) has been politely cancelled and any shared contact details have been cleared.</p>
        <p><a href="${siteUrl}/browse" style="display:inline-block;padding:10px 18px;background:#16361D;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Browse neighbors</a></p>
      </div>
    `;
  } else {
    subject = `Update on your meetup request with ${requestRow.person_name}`;
    text = [
      `${requestRow.person_name} isn't able to make ${requestRow.spot} (${requestRow.slot_label}) right now.`,
      ``,
      `Browse other neighbors free near you: ${siteUrl}/browse`,
    ].join('\n');
    html = `
      <div style="font-family: system-ui, sans-serif; color: #172119; max-width: 560px; line-height: 1.5;">
        <h2 style="margin-bottom: 8px;">Meetup request update</h2>
        <p>${personNameEsc} declined your meetup request for <strong>${spotEsc}</strong> (${slotEsc}).</p>
        <p><a href="${siteUrl}/browse" style="display:inline-block;padding:10px 18px;background:#9D3D26;color:#fff;text-decoration:none;border-radius:8px;font-weight:600;">Browse neighbors</a></p>
      </div>
    `;
  }

  const sent = await sendResendEmail({
    apiKey: resendApiKey,
    from: fromEmail,
    to: recipientEmail,
    subject,
    html,
    text,
  });

  if (!sent) {
    return jsonResponse({ error: 'Email provider request failed.' }, 502);
  }

  return jsonResponse({ ok: true, event: eventType });
});
