# Architecture: the services and how they connect

This is the plain-English map of every outside service 100 Hangers uses, why it's there, and how they hand off to each other. For how the app works inside (the data model, the cap trigger, photos), see [`DESIGN.md`](DESIGN.md).

## The big picture

Think of the app as a small shop:

- **GitHub Pages** is the storefront. It hands out the app itself, the same files to everyone.
- **Supabase** is the back office and the vault. It knows who you are, holds your closet, and enforces the 100 hanger rule.
- **Resend** is the courier. When you sign in, it delivers the email with your code.
- **Cloudflare DNS** is the notary. It publicly vouches that Resend may send mail for `christian-wallace.com`, so inboxes trust the courier.
- **GitHub Actions** is the construction crew. It builds the storefront and changes the back office, but only from what's merged in this repo.

```mermaid
flowchart LR
  you["You<br/>iPhone home screen app<br/>or a browser"]
  pages["GitHub Pages<br/>serves the built app"]
  supa["Supabase<br/>Auth + Postgres + Storage"]
  resend["Resend<br/>sends auth email"]
  inbox["Your inbox"]
  cf["Cloudflare DNS<br/>christian-wallace.com"]
  repo["GitHub repo"]
  actions["GitHub Actions"]

  you -->|1. loads the app| pages
  you -->|2. asks for a sign-in code| supa
  supa -->|3. SMTP| resend
  resend -->|4. email with code| inbox
  inbox -.->|checks DKIM, SPF, DMARC| cf
  you -->|5. types code, gets a session, reads and writes your closet| supa
  repo --> actions
  actions -->|build and deploy| pages
  actions -->|db push on merge| supa
```

## One sign-in, start to finish

1. You open the app from the home screen. Your phone downloads the app's files from GitHub Pages. That's all Pages does: it never sees your data.
2. You type your email and tap send. The app asks Supabase Auth for a one-time code. Sign-ups are off, so this only works for an account that already exists.
3. Supabase hands the email to Resend over SMTP, the same protocol any mail client uses to send, using an API key as the password.
4. Resend sends it from `no-reply@mail.christian-wallace.com`. Your inbox looks up that domain's DNS records in Cloudflare to check the email is really allowed to come from there, then delivers it.
5. You type the code. Supabase gives the app a session (a short-lived token it renews in the background). Every read and write after that carries the token, and Row Level Security in Postgres only ever shows you your own rows.

## One photo, start to finish

1. You tap **Add an item** and the iPhone camera opens. The app shrinks the photo to a 1600px JPEG in the browser, about 300 KB.
2. It uploads to the private `item-photos` bucket at `<your user id>/<uuid>.jpg`. A storage policy only lets you write inside the folder named after your own user id, and the bucket refuses anything that isn't a JPEG under 5 MB.
3. It inserts an `items` row with just `photo_path`. The table grant lets the app insert, RLS checks the row is yours, and the cap trigger blocks hanger 111. If the insert fails, the app deletes the photo it just uploaded.
4. The grid reloads and shows the photo through a signed link that lasts an hour.

## Rapid capture: ten photos in a row

- **Live camera:** **Rapid capture** opens the camera inside the app (`getUserMedia`), so each hanger is one tap on the shutter, not a trip to the camera app and back.
- **Queue:** each snap becomes a 1600px JPEG and joins an upload queue. Two upload at a time while you move to the next hanger, like a worker pool draining a job queue.
- **Same path as one photo:** every queued photo goes through the same upload and insert as **Add an item**, so storage policies, RLS and the cap trigger all still apply.
- **Cap:** the shutter stops at the hanger room left. The trigger's advisory lock is the real guard if two uploads race at the limit.
- **Failures:** a failed photo stays in the strip with a red border and its error, and **Retry** sends it again. Photos still waiting are lost if the app is force-closed before they upload.
- **Live grid:** the grid behind refreshes after each saved photo, so tapping **Done** early is safe.
- **No camera:** if the camera is blocked or missing, **Pick photos** takes a batch from the photo library into the same queue.

## One edit, start to finish

1. You tap a hanger. The sheet reuses the grid's signed photo link and reads that item's details.
2. You change a few fields and tap **Save**. The app sends only what changed, as one update to that row.
3. The column grant only lets the app touch detail fields, RLS checks the row is yours, and the `updated_at` trigger stamps it.
4. The sheet closes and the grid reloads.

## One removal, start to finish

1. On the item sheet you tap **Remove from closet**, then how it left.
2. The app sends one update: `removed_at` now and the `exit_reason`. The column grant allows only these two plus the detail fields.
3. The `items_exit_logged` check makes sure a reason came with it, and RLS checks the row is yours.
4. The grid reloads. `closet_status` only counts rows with no `removed_at`, so the counter drops and a hanger is free.

## Staying at 100

- **Banner and nag:** both live only in the app, from the `closet_status` counter. The nag counts as "opening" on a cold start or after 30 seconds in the background.
- **Full:** the app shows the trigger's own message before you tap, and the trigger still says no if an add gets through.
- **Mode switch:** one upsert on `closet_settings` with just `mode`. The column grant allows nothing else, and `enforce_strict_switch()` refuses Strict over 100, holding the same per-user lock as the cap trigger so a switch and an add can't race.

## Staying on the latest version

The app is a PWA, so a service worker caches it on your phone. On every return to the foreground, the app asks GitHub Pages for a newer version and reloads itself if there is one, because iOS rarely checks on its own.

## The services

### GitHub Pages: hosting

- **What it is:** free static hosting for files built from a GitHub repo.
- **Why:** the app is just HTML, JavaScript and CSS after it's built. No server to run, and it lives next to the code.
- **Analogy:** a CDN bucket, like S3 plus CloudFront, with no knobs.
- **Config:** `.github/workflows/deploy-pages.yml` (code). Settings > Pages > Source = GitHub Actions, and the repo variables `SUPABASE_URL` and `SUPABASE_ANON_KEY` (dashboard).
- **Live at:** https://cdub-63.github.io/100hangers/
- **Cost:** free for a public repo.

### GitHub Actions: CI and deploys

- **What it is:** jobs that run on GitHub's machines when something happens in the repo.
- **Why:** it's the only path for changes to reach the app and the database, so the repo stays the source of truth.
- **Analogy:** Jenkins or Argo CD. The PR is the plan, the merge is the apply.
- **Workflows:**
  - `ci.yml`: lint and build the app on every PR.
  - `db-test.yml`: spins up a throwaway local Supabase and runs the cap tests.
  - `deploy-db.yml`: dry run of migrations on a PR, `supabase db push` on merge. It connects through Supabase's IPv4 session pooler, because GitHub's runners have no IPv6 and the database's direct address is IPv6 only.
  - `deploy-pages.yml`: builds and publishes the app. Run by hand from the Actions tab for now.
- **Secrets:** `SUPABASE_ACCESS_TOKEN` and `SUPABASE_DB_PASSWORD` are repo secrets. Variables `SUPABASE_PROJECT_REF`, `SUPABASE_POOLER_HOST`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
- **Cost:** free for a public repo.

### Supabase: Auth, database and storage

- **What it is:** managed Postgres with sign-in, file storage and an auto-generated API on top.
- **Why:** one service covers the whole backend for a one-user app, and it's plain Postgres underneath, so it can move later.
- **Analogy:** RDS, Cognito and S3 bundled into one project.
- **Parts we use:**
  - **Auth:** passwordless email sign-in, sign-ups off, one user.
  - **Postgres:** `items`, `closet_settings`, the `closet_status` view, the hanger cap trigger, and Row Level Security on everything.
  - **Storage:** the private `item-photos` bucket, one folder per user.
- **Config:** schema, rules and storage policies in `supabase/migrations/` (code). Auth settings, URLs, SMTP and email templates in the dashboard (see the runbook).
- **Keys:** the publishable key (`sb_publishable_...`) is meant to be public; RLS decides what it can do. The service role key never goes in the repo or the app.
- **Cost:** free tier. A free project pauses after about a week with no activity; opening the app or the dashboard wakes it.

### Resend: sending auth email

- **What it is:** an email sending service. Supabase hands it each email over SMTP.
- **Why:** Supabase's built-in sender is for testing. It only allows a few emails an hour and won't let you edit email templates. Adding our own sender unlocked the template (needed for the iPhone code) and lifted the limit. See [ADR 0005](adr/0005-resend-for-auth-email.md).
- **Analogy:** a mail relay, like pointing a server at Amazon SES instead of running Postfix.
- **Setup:** domain `mail.christian-wallace.com` in region us-east-1, click and open tracking off. One API key, `supabase-auth`, with sending access to that domain only. It's stored in 1Password and pasted into Supabase as the SMTP password.
- **Config:** Resend dashboard and the Supabase SMTP settings (dashboard).
- **Cost:** free tier (at the time of writing, about 3,000 emails a month and 100 a day, one domain).

### Cloudflare DNS: proving who may send

- **What it is:** the DNS host for `christian-wallace.com`, the same zone as the personal site.
- **Why:** inboxes reject or spam-folder mail that a domain hasn't vouched for. These records are the vouching.
- **Analogy:** a signed letter of authority, posted publicly for anyone to check.
- **Records added for Resend:**
  - **DKIM** (`resend._domainkey.mail`, TXT): a public key. Resend signs each email with the matching private key, so an inbox can tell it wasn't forged or changed.
  - **Return path** (`send.mail` and `rsend.mail`, CNAME to Resend's hosts): where bounces go, and what SPF checks. These must be **DNS only** (grey cloud), not proxied, or the checks fail.
  - **DMARC** (`_dmarc`, TXT `v=DMARC1; p=none;`): tells inboxes the domain uses DKIM and SPF. `p=none` means "report, don't reject" while it's new.
- **Config:** Cloudflare dashboard.
- **Cost:** free.

## What's in code and what's in a dashboard

| Lives in this repo | Lives in a dashboard (for now) |
| --- | --- |
| App code (`web/`) | Supabase auth settings: sign-ups off, Site URL, redirect URLs |
| Database schema, cap rule, RLS, storage policies (`supabase/migrations/`) | Supabase SMTP settings and the Magic Link email template |
| CI, tests and deploys (`.github/workflows/`) | Resend domain and API key |
| Task board (`.github/backlog.json`) | Cloudflare DNS records |
| Pages build settings | GitHub repo settings: Pages source, secrets and variables |

The right-hand column is what you'd have to redo by hand to rebuild from scratch, so the steps are written down in [`runbooks/auth-setup.md`](runbooks/auth-setup.md). Candidates to move into code later:

- **Supabase auth and SMTP:** `supabase config push` from `config.jsonc`, once it has a per-project override and the CI token has Auth access. The SMTP password would come from a repo secret.
- **Cloudflare DNS:** Terraform or OctoDNS for the `christian-wallace.com` zone.
- **GitHub settings:** Terraform's GitHub provider, if it ever earns the setup.

## What costs money

Nothing, today. Every service above is on a free tier. The first limits you'd hit with real users are Supabase's database and storage size and Resend's daily email count.
