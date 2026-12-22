// Vercel Serverless Function: POST /api/contact
// Sends contact form submissions via Resend when RESEND_API_KEY is configured.
// Never logs message bodies or secrets.

interface ContactRequestBody {
  name?: unknown;
  email?: unknown;
  topic?: unknown;
  details?: unknown;
  website?: unknown; // honeypot
}

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX = 5;
const ipHits = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const entry = ipHits.get(ip);
  if (!entry || entry.resetAt <= now) {
    ipHits.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return true;
  }
  if (entry.count >= RATE_LIMIT_MAX) return false;
  entry.count += 1;
  return true;
}

function isValidEmail(value: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value) && value.length <= 254;
}

export default async function handler(
  req: {
    method?: string;
    headers?: Record<string, string | string[] | undefined>;
    body?: ContactRequestBody | string;
  },
  res: {
    status: (code: number) => { json: (body: unknown) => void };
    setHeader: (name: string, value: string) => void;
  },
): Promise<void> {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const forwarded = req.headers?.['x-forwarded-for'];
  const ip =
    (typeof forwarded === 'string' ? forwarded.split(',')[0] : forwarded?.[0])?.trim() ||
    'unknown';
  if (!checkRateLimit(ip)) {
    res.status(429).json({ error: 'Too many requests. Please wait a minute and try again.' });
    return;
  }

  let parsed: ContactRequestBody = {};
  if (typeof req.body === 'string') {
    try {
      parsed = JSON.parse(req.body) as ContactRequestBody;
    } catch {
      res.status(400).json({ error: 'Invalid JSON request body.' });
      return;
    }
  } else if (req.body && typeof req.body === 'object') {
    parsed = req.body;
  }

  // Honeypot trap: silently accept bot submissions without sending email
  if (typeof parsed.website === 'string' && parsed.website.trim().length > 0) {
    res.status(200).json({ ok: true });
    return;
  }

  const name = typeof parsed.name === 'string' ? parsed.name.trim() : '';
  const email = typeof parsed.email === 'string' ? parsed.email.trim().toLowerCase() : '';
  const topic = typeof parsed.topic === 'string' ? parsed.topic.trim().slice(0, 120) : 'General inquiry';
  const details = typeof parsed.details === 'string' ? parsed.details.trim() : '';

  if (name.length < 2 || name.length > 120) {
    res.status(400).json({ error: 'Please enter your name (2–120 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  if (details.length < 10 || details.length > 4000) {
    res.status(400).json({ error: 'Please describe your request (10–4000 characters).' });
    return;
  }

  const resendApiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CONTACT_TO_EMAIL || 'thirdplacecoffeeke@gmail.com';
  const fromEmail = process.env.CONTACT_FROM_EMAIL || 'ThirdPlace Kenya <onboarding@resend.dev>';

  if (!resendApiKey) {
    res.status(503).json({
      error: 'Direct form delivery is not configured yet. Please use your email app below.',
      configured: false,
    });
    return;
  }

  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: fromEmail,
        to: [toEmail],
        reply_to: email,
        subject: `[ThirdPlace Kenya Support] ${topic} from ${name}`,
        text: `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\nDetails:\n${details}`,
      }),
    });

    if (!response.ok) {
      res.status(502).json({
        error: 'We could not deliver your message automatically. Please use your email app below.',
      });
      return;
    }

    res.status(200).json({ ok: true });
  } catch {
    res.status(502).json({
      error: 'We could not deliver your message automatically. Please use your email app below.',
    });
  }
}
