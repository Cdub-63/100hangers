# 0005: Send auth email through Resend

- Status: accepted
- Date: 2026-12-27

## Context

Signing in on the iPhone home screen app needs the one-time code in the email (see DESIGN.md, Sign-in). The runbook's step was to add `{{ .Token }}` to Supabase's Magic Link template. Supabase now locks template edits until a project uses its own SMTP server, so that step stopped working. The built-in sender also allows only a few emails an hour.

## Decision

Use Resend as the SMTP sender for Supabase Auth, from `no-reply@mail.christian-wallace.com`. The domain is verified with DKIM, return path and DMARC records in Cloudflare. Supabase connects to `smtp.resend.com` on port 465 with an API key that can only send for that domain.

Alternatives considered:

- **Amazon SES:** cheap and familiar, but a new account starts in a sandbox that needs a support request to leave, which is a lot for one user's sign-in email.
- **Gmail SMTP:** sends from a personal address with an app password tied to a Google account, and Google can turn it off.
- **Postmark or SendGrid:** fine, but no better than Resend's free tier here.

## Consequences

- Email templates can be edited, and the rate limit is Resend's free tier, not Supabase's.
- Sign-in now depends on Resend and on the Cloudflare DNS records. If either breaks, codes stop arriving. Check Resend's Logs first.
- A sending subdomain (`mail.`) keeps the main domain's mail reputation separate.
- The API key lives in 1Password and in Supabase's SMTP settings, never in the repo. Rotate it in Resend and paste the new one into Supabase.
- Setup is dashboard-only for now (see ARCHITECTURE.md for moving it into code).
