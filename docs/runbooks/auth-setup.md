# Runbook: sign-in, email and deploy (issues #2, #5, #6)

These are the steps done in dashboards rather than code. If you ever rebuild the project, this is the checklist. For how the services fit together, see [`../ARCHITECTURE.md`](../ARCHITECTURE.md).

## Why

The database already locks every row to its owner with Row Level Security. Sign-in is what gives you an owner. With one user, the right shape is a closed allowlist: you create your own account, then close sign-ups, the same way you'd add one IAM user and deny the rest.

Closing sign-ups isn't what protects your data, since RLS already does. It stops strangers from creating accounts and filling your free-tier storage.

## Where each setting lives

| Setting | Local (`supabase start`) | Your Supabase project |
| --- | --- | --- |
| Site URL and redirect URLs | `supabase/config.jsonc` (this PR) | Dashboard, steps below |
| Email sign-in on | `config.jsonc` (on by default) | Dashboard, on by default |
| New sign-ups | `config.jsonc` (left on for local testing) | Dashboard, turned off in step 4 |
| SMTP sender and email templates | Not used (local Supabase catches mail in Inbucket) | Dashboard, see "Custom email sender" |

For now the project's auth settings are set in the dashboard. Moving them into code is the follow-up at the end.

## Turn on sign-in (dashboard, about 5 minutes)

1. **Authentication > Sign In / Providers > Email:** check that Email is enabled. Leave "Confirm email" on.
2. **Authentication > URL Configuration:** set Site URL to `http://localhost:5173`, and add `http://localhost:5173` under Redirect URLs. Once the Pages deploy (issue #5) is live, add its URL too, like `https://cdub-63.github.io/100hangers/`.
3. **Authentication > Users > Add user > Create new user:** your email, a password from 1Password, and "Auto Confirm User" checked.
4. **Authentication > Sign In / Providers:** turn off **Allow new users to sign up**.

## Done when

You appear under Authentication > Users, and sign-ups are off.

## If your user is stuck as unconfirmed

Sending an invite or confirmation with sign-ups off fails with "Signups not allowed for this instance", so the user can sit unconfirmed with no way to fix it. This happened on Dec 27, 2026. The fix:

1. **Authentication > Sign In / Providers:** turn **Allow new users to sign up** on.
2. **Authentication > Users:** open your user and send the confirmation email. Click the link in it.
3. Turn **Allow new users to sign up** back off right away.

Check: your user shows a confirmed date under Authentication > Users.

## Custom email sender: Resend (needed for issue #6)

Supabase locks email template edits until the project uses its own SMTP server, and its built-in sender allows only a few emails an hour. Resend fixes both. Why Resend: [ADR 0005](../adr/0005-resend-for-auth-email.md).

### 1. Add the domain in Resend

1. Sign up at resend.com.
2. **Domains > Add domain:** `mail.christian-wallace.com`, region us-east-1. Under advanced options, set the custom return path to `send`.
3. Turn click tracking and open tracking off. Auth emails don't need them, and tracking rewrites the sign-in link.

### 2. Add the DNS records in Cloudflare

In the `christian-wallace.com` zone, add the records Resend's domain page shows, copying each value exactly:

| Type | Name | What it's for |
| --- | --- | --- |
| TXT | `resend._domainkey.mail` | DKIM: the public key that proves Resend signed the email |
| CNAME | `send.mail` | Return path: bounces and the SPF check |
| CNAME | `rsend.mail` | Return path, second record Resend asks for |
| TXT | `_dmarc` | DMARC: `v=DMARC1; p=none;` (report, don't reject) |

Set both CNAMEs to **DNS only** (grey cloud). Proxied records break verification. Then click **Verify** in Resend and wait for it to show Verified.

### 3. Make an API key

**API Keys > Create:** name `supabase-auth`, permission **Sending access**, limited to `mail.christian-wallace.com`. Save it in 1Password. It's shown once, and it never goes in this repo.

### 4. Point Supabase at Resend

**Authentication > Emails > SMTP Settings:** enable custom SMTP, then:

| Field | Value |
| --- | --- |
| Sender email | `no-reply@mail.christian-wallace.com` |
| Sender name | `100 Hangers` |
| Host | `smtp.resend.com` |
| Port | `465` |
| Username | `resend` |
| Password | the `supabase-auth` API key from 1Password |

Save. Supabase's email rate limit is now Resend's, not the built-in one.

### 5. Add the code to the Magic Link email (issue #6)

The sign-in screen accepts the emailed link or a code. On a computer the link is enough. On the iPhone home screen app the link opens Safari instead of the app, so you type the code.

**Authentication > Emails > Templates > Magic Link:** under the sign-in link, add:

```html
<p>Or type this code in the app: <strong>{{ .Token }}</strong></p>
```

Save, then send yourself a code from the app to check it arrives.

### If codes stop arriving

Check Resend's **Logs** first: it shows whether Supabase handed over the email and whether the inbox accepted it. If the domain shows unverified, a DNS record changed or got proxied.

## Deploy the app to GitHub Pages (issue #5)

1. **Repo Settings > Pages:** Source = **GitHub Actions**.
2. **Repo Settings > Secrets and variables > Actions > Variables:** add
   - `SUPABASE_URL`: the project URL (`https://<project ref>.supabase.co`)
   - `SUPABASE_ANON_KEY`: the publishable key (`sb_publishable_...`). It's public by design; RLS protects the data.
3. **Actions > Deploy web app to GitHub Pages > Run workflow** on `main`.
4. Open https://cdub-63.github.io/100hangers/. On the iPhone: Safari > Share > **Add to Home Screen**.

The Pages URL must be in Supabase's Redirect URLs (step 2 of "Turn on sign-in") or the email link won't come back to the app. Deploys are manual for now. To deploy on every merge, uncomment the `push` trigger in `.github/workflows/deploy-pages.yml`.

## Follow-up: auth config as code

`supabase config push` can apply the auth settings from `config.jsonc` to the project, like `terraform apply` for auth. It isn't wired into CI yet, for two reasons:

- `config.jsonc` holds local values (localhost URLs, sign-ups on). Pushing it as is would put those on the project. It needs a per-project override first.
- The CI token only has Database access. Pushing auth config needs an Auth permission added to the token.

That's worth its own small issue now that the app has a real URL. The SMTP settings could move with it, with the Resend key as a repo secret.
