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

## 3. Email templates

Branded templates are in `supabase/templates/`:

- `confirm-signup.html`
- `reset-password.html`
- `magic-link.html`

Paste them into **Authentication → Email Templates**. Keep the Supabase
variables (`{{ .ConfirmationURL }}`, `{{ .Token }}`, `{{ .SiteURL }}`,
`{{ .Email }}`, `{{ .RedirectTo }}`).

## 4. Adult-only signup (18+)

- The sign-up form requires a date of birth and rejects anyone under 18.
- Sign-up sends `birth_date` (YYYY-MM-DD) and `age_18_plus: true` in user metadata.
- Migration `032_adult_signup.sql` adds a `BEFORE INSERT` trigger on `auth.users` that rejects missing, invalid, future, or under-18 birth dates at the database boundary.
- Existing auth users are unaffected. Any script that creates new auth users must include adult `birth_date` metadata.
- This is a self-declared date-of-birth check, not government ID verification.

## 5. SMTP / delivery

A `200` from the Auth API only means Supabase accepted the request. It does not
prove Gmail delivered the message. Before launch:

- [ ] Configure custom SMTP (or verify the Supabase sender).
- [ ] Confirm SPF, DKIM and DMARC for the sending domain.
- [ ] Send one real confirmation, one reset, and one magic link to a controlled
      mailbox and confirm they arrive.
- [ ] Re-check `last_sign_in_at` / `confirmation_sent_at` in the database after
      the click.

Do not put SMTP passwords or service-role keys in the repo.
