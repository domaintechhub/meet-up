# Auth setup checklist (Supabase Dashboard)

The app-side routes are in place (`/forgot-password`, `/reset-password`,
`/auth/callback`). The remaining auth settings are project configuration, not
repo code. Apply these in **Supabase Dashboard → Authentication**.

## 1. Providers → Email

- [x] Email provider enabled (verified: `external.email = true`).
- [x] Confirm email enabled. The public settings endpoint currently returns
      `mailer_autoconfirm=false`, which means new accounts must confirm.
- [ ] **Secure email change** enabled (requires confirmation on both old and
      new address).
- [ ] Password reset enabled.

## 2. URL configuration

Set **Site URL**:

```
https://www.thirdplacecoffee.online
```

Add these **Redirect URLs**:

```
https://www.thirdplacecoffee.online/auth/callback
https://www.thirdplacecoffee.online/reset-password
https://www.thirdplacecoffee.online/me
http://localhost:3000/**
```

`/auth/callback` is an alias for the recovery screen and preserves the
recovery hash/query. The existing `/login?mode=recovery` link also continues to
work.

## If you see `email rate limit exceeded`

This comes from **Supabase Auth**, not from the app. The built-in email sender
has a small hourly allowance, and the same address also has a short (about
60 second) cooldown between messages. It is most often triggered by clicking
resend several times, or by requesting a reset immediately after a signup
confirmation email.

What the app already does:

- A 60-second per-action cooldown disables the reset/resend/sign-up button and
  shows a countdown, so a second click cannot fire another request.
- The raw error is replaced with guidance to check inbox/spam and wait.
- Signup still requires confirmation (`mailer_autoconfirm=false`).

What only the owner can change in the dashboard:

1. **Authentication → Rate Limits** — raise the email limit *after* custom SMTP
   is configured. Raising it on the built-in sender does not make delivery
   reliable.
2. **Authentication → SMTP Settings** — configure custom SMTP (for example
   Resend, Postmark, SES, or Google Workspace). Then verify SPF, DKIM and DMARC.
3. Send one confirmation, one reset, and one magic link to a controlled mailbox
   and confirm they arrive. A `200` from the Auth API does not prove delivery.

Do not repeatedly retry while the limit is active; each attempt can extend the
wait and may count against the provider's quota.

## 3. Email templates

Branded templates are in `supabase/templates/`:

- `confirm-signup.html`
- `reset-password.html`
- `magic-link.html`

Paste them into **Authentication → Email Templates**. Keep the Supabase
variables (`{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .SiteURL }}`,
`{{ .Email }}`, `{{ .RedirectTo }}`).

## 4. SMTP / delivery

A `200` from the Auth API only means Supabase accepted the request. It does not
prove Gmail delivered the message. Before launch:

- [ ] Configure custom SMTP (or verify the Supabase sender).
- [ ] Confirm SPF, DKIM and DMARC for the sending domain.
- [ ] Send one real confirmation, one reset, and one magic link to a controlled
      mailbox and confirm they arrive.
- [ ] Re-check `last_sign_in_at` / `confirmation_sent_at` in the database after
      the click.

Do not put SMTP passwords or service-role keys in the repo.
