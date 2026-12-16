# Authentication + Email Setup (Supabase, Resend, Vercel)

Goal: make sign-up, confirmation, recovery, password policy, rate limiting, and
transactional email reliable for launch. **No secrets in repo. Nothing here runs
automatically.** Work on staging first. Fill placeholders yourself.

Production origin: `https://thirdplacecoffee.online`. Keep `SITE_URL`,
`VITE_SITE_URL`, and Supabase Site URL aligned to this origin + trailing `/`.

---

## Supabase Auth — Site URL + Redirects
- [ ] **Site URL:** `https://thirdplacecoffee.online/`
      How to verify: Supabase > Authentication > URL Configuration > Site URL shows exactly this. Confirm/recovery emails link back to this origin.
- [ ] **Additional Redirect URLs** include:
  - `https://thirdplacecoffee.online/**`
  - `https://thirdplacecoffee.online/login`
  - `https://thirdplacecoffee.online/login?mode=recovery`
  - `https://thirdplacecoffee.online/signup`
  - Remove old `meet-up-domaintech` URLs unless still used.
      How to verify: request password reset + verification to a test inbox; click link; lands on `/login`, `/login?mode=recovery`, or `/signup`, not an unauthorized domain.
- [ ] **Site URL `VITE_SITE_URL`** (Vercel + local `.env`): `https://thirdplacecoffee.online`
      How to verify: in app, `getRequiredSiteUrl()` returns this; reset `redirectTo`, `emailRedirectTo`, verification all derive from `VITE_SITE_URL`.

## Supabase Auth — Email
- [ ] **Email confirmation required** (Sign up > Require email confirmation ON).
      How to verify: new signup cannot post/request; confirmation email received; after confirming, can proceed.
      Staging only: `npm run staging:auth` (see `docs/STAGING.md`) sets
      `mailer_autoconfirm=true` and raises send/verify rate limits for the
      staging project. Never run it against production; production keeps
      confirmation required.
- [ ] **Custom SMTP = Resend** (Supabase > Authentication > SMTP Settings):
  - Host/port: Resend SMTP settings (`smtp.resend.com`, port 465 or 587)
  - Username/password: per Resend instructions (placeholder `<RESEND_SMTP_USERNAME>`, `<RESEND_SMTP_PASSWORD>`; **not** printed)
  - Sender address + name: `<VERIFIED_SENDER_EMAIL>`, e.g. `ThirdPlace <noreply@your-domain>`
      How to verify: send test email; arrives from verified sender; no Resend "sandbox only" restriction.
- [ ] **Email templates** (Authentication > Emails): brand ThirdPlace Kenya; correct links; English; check `{{ .ConfirmationURL }}` / `{{ .SiteURL }}`; confirmation, recovery, magic-link, email-change templates; no secrets in templates.
      How to verify: send test; rendering correct; links point to production `/login`, `/login?mode=recovery`; no placeholder URLs.
- [ ] **Resend verified sender/domain** (Resend dashboard > Domains):
  - Add sending domain (e.g. `send.your-domain` or root domain)
  - Verify **SPF**, **DKIM**, **DMARC** DNS records at your DNS provider
  - Sender address on verified domain
      How to verify: Resend domain status "Verified"; send test to Gmail + Outlook + Kenyan provider; inbox placement, not spam; check DMARC alignment.

## Supabase Auth — Password + Security
- [ ] **Password minimum length 10** (Authentication > Passwords / Settings): min length `10`.
      How to verify: try password `short123` on signup/reset; rejected; `10+` accepted.
- [ ] **Leaked-password protection** ON (may require Pro; note if unavailable on Free).
      How to verify: attempt known breached password (test-only); rejected; check dashboard status.
- [ ] **Rate limits** (Authentication > Rate Limits) conservative:
  - email confirmation / verification sends
  - password recovery sends
  - signup attempts
  - sign-in attempts
  - OTP attempts
  - token refresh
      How to verify: trigger repeated requests to a test inbox; throttled after limit; legitimate single requests work; no real users locked out during testing.
- [ ] **Attack protection / CAPTCHA** (optional; Supabase > Attack Protection): Turnstile or hCaptcha secret key + site key `VITE_TURNSTILE_SITE_KEY` (or hCaptcha equivalent); pass `options.captchaToken`.
      How to verify: sign-up + reset require challenge; valid token succeeds; invalid/missing token rejected; dev can skip when site key absent.
- [ ] **MFA on accounts** for Supabase, Vercel, GitHub, Resend owners.
      How to verify: login requires second factor; recovery codes stored securely.

## Edge Function secrets (Supabase Dashboard > Edge Functions > Secrets, or `supabase secrets set`; **never `VITE_*`**)
- [ ] `SUPABASE_URL`
- [ ] `SUPABASE_ANON_KEY` (public anonymous/publishable key; safe for clients, still server-passed)
- [ ] `SUPABASE_SERVICE_ROLE_KEY` **secret; server only; never `VITE_*`; never print/commit**
      How to verify: `npm run build` rejects `VITE_SUPABASE_SERVICE_ROLE_KEY`; repo scan finds no `sb_secret_` / `service_role` payload in `dist`.
- [ ] `RESEND_API_KEY` **secret; send-only Resend API key; server only**
      How to verify: `meetup-request-notify` + `weekly-digest` send test; no key in repo or `VITE_*`.
- [ ] `WEBHOOK_SECRET` **secret** (meetup-request-notify `x-webhook-secret`; only if DB webhook enabled; not `WEBHOOK_SECRET` in `VITE_*`)
- [ ] `DIGEST_CRON_SECRET` **secret** (weekly-digest `x-cron-secret`; matching cron schedule `x-cron-secret` header)
- [ ] `ADMIN_ALLOWED_ORIGIN` = `https://thirdplacecoffee.online`
- [ ] `SITE_URL` = `https://thirdplacecoffee.online`
- [ ] `NOTIFY_FROM_EMAIL` (verified sender; e.g. `ThirdPlace <noreply@your-domain>`; required in production; not `VITE_*`)
- [ ] `SUPPORT_EMAIL` (reply-to / support; not `VITE_*`; check actual function support before enabling)
      How to verify: redeploy functions; send test; correct `From`, `Reply-To`, `unsubscribe`, links; failures logged without secrets; production fails clearly if `RESEND_API_KEY` / `NOTIFY_FROM_EMAIL` unset.
- [ ] `PLACES_PROVIDER` + provider keys only if used; not `VITE_*`.
- [ ] **Rule:** No secret or service-role key may appear in repo, logs, browser bundle, `VITE_*`, screenshots, or commits. `SUPABASE_SERVICE_ROLE_KEY`, `RESEND_API_KEY`, `WEBHOOK_SECRET`, `DIGEST_CRON_SECRET`, `SUPABASE_JWT_SECRET`, `SUPABASE_SECRET_KEY`, provider keys are server-only. Publishable/anon key may be exposed intentionally but is not a secret. 

## Vercel — environment + deploy
- [ ] Production env: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `VITE_SITE_URL=https://thirdplacecoffee.online`
- [ ] `VITE_ALLOW_DEMO_IN_PROD` absent or `false`; `VITE_SHOW_SAMPLE_DATA` absent/false
- [ ] No `VITE_*` secrets
- [ ] Redeploy after changing `VITE_*` (Vite inlines at build)
- [ ] `SITE_URL`, `ADMIN_ALLOWED_ORIGIN`, Edge Function secrets set; redeploy functions
- [ ] Preview uses **staging** Supabase + preview `VITE_SITE_URL` (see `docs/STAGING.md`); production uses production Supabase

## End-to-end tests (staging; see `docs/QA_TWO_ACCOUNTS.md`)
- [ ] Sign up new confirmed user
- [ ] Confirmation email arrives + link works; unconfirmed cannot post
- [ ] Forgot password -> `/login?mode=recovery` -> reset -> sign in
- [ ] Expired/reused link shows friendly error + resend
- [ ] Password reset `redirectTo` + `emailRedirectTo` use `VITE_SITE_URL`
- [ ] Rate limit test on test inbox
- [ ] Resend test to Gmail, Outlook, Kenyan provider; inbox placement + spam score
- [ ] `meetup-request-notify` test (created/accepted/declined) once per event; `weekly-digest` test one recipient

## Final production checks
```bash
npm run lint && npm test && npm run build
bash scripts/verify-prod.sh https://thirdplacecoffee.online
```
Do not run verification in loops.
