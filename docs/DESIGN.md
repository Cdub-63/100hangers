# Design: how 100 Hangers works

This is a living doc. It describes the system as it is today and where it can go. Change it in the same PR as the code it describes.

New to the services? Start with [`ARCHITECTURE.md`](ARCHITECTURE.md), a plain-English map of GitHub Pages, Supabase, Resend and Cloudflare and how they connect.

## The big picture

The whole product is one rule: **you own 100 hangers, and that's it.** Everything else exists to keep that rule true and easy to live with.

The setup is deliberately boring. Think of it like a homelab service before it ever sees production: one user, one managed database, one static site, and every piece defined in this repo.

```mermaid
flowchart LR
  phone["iPhone<br/>(home screen web app)"] -->|HTTPS| pages["GitHub Pages<br/>static PWA build"]
  phone -->|supabase-js + JWT| api["Supabase API<br/>(PostgREST + Auth)"]
  api --> db[("Postgres<br/>items, closet_settings<br/>cap trigger + RLS")]
  phone -->|signed upload/download| storage["Supabase Storage<br/>item-photos (private)"]
  repo["This repo"] -->|GitHub Actions| pages
  repo -->|supabase db push| db
```

| Layer | Today | Why |
| --- | --- | --- |
| Client | React + TypeScript web app, built with Vite, installable as a PWA | Runs on the iPhone from the home screen with no App Store, Xcode or developer account. One codebase works on any phone or laptop later. |
| Hosting | GitHub Pages, deployed by GitHub Actions | Free, static, and lives next to the code. |
| Backend | Supabase: Postgres, Auth, Storage | Managed Postgres with auth and file storage built in. No servers to run for a one-user app. |
| Infra as code | `supabase/migrations/` for the database, `.github/workflows/` for CI and deploy, `.github/backlog.json` for the board | Nothing important is click-ops. Rebuild everything from the repo. |

## Core rules, and where each one is enforced

The database is the source of truth for the rules, the same way a Kubernetes ResourceQuota is enforced by the API server and not by `kubectl`. The app nags; the database says no.

| Rule (his call) | Enforced in |
| --- | --- |
| One row in `items` = one hanger. A suit is one row, so one hanger. | Data model |
| A photo is all it takes to add an item. | `items.photo_path` is the only required field |
| Strict 100: item 101 is rejected. | `enforce_hanger_cap()` trigger |
| Flex: up to 10 extra (110 max), nagging the whole time over 100. | Trigger rejects 111; app shows the nag |
| No overflow deadline, but staying over 100 is annoying. | App (banner, nag on open) |
| Every exit is logged: donated, sold, traded, gifted, trashed. | `items_exit_logged` check: `removed_at` and `exit_reason` go together |
| Size is the US size. A tag size field can come back when it's needed. | `items.us_size` |
| Fields stay minimal: only what you'd actually fill in. | The schema and the edit sheet |
| Only you can see your closet. | Row Level Security on every table and the photo bucket |

## Data model (Phase 1)

- **`closet_settings`**: one row per user. `mode` (`strict` or `flex`, default `flex`), `hanger_limit` (fixed at 100), `flex_overflow` (default 10, max 10). Created automatically with the first item.
- **`items`**: `photo_path` (required), then optional `name`, `brand`, `color`, `us_size`, `condition` (new, good, falling_apart), `acquired_on`, `notes`. Removal sets `removed_at` and `exit_reason`; the row stays, so you have a history of what left and how.
- **`closet_status`** (view): `hangers_used`, `hard_cap` and `mode` for the counter.

### The cap trigger

`enforce_hanger_cap()` runs before an insert, and before an update that brings a removed item back. It:

1. Takes a per-user advisory lock, so two fast captures can't both slip in at the limit.
2. Reads the mode and computes the hard cap (100 or 110).
3. Counts active hangers and raises `Closet is full. Trade something out first.` if adding one would go over.

The app shows that message as is. Tested against Postgres 16: photo-only insert, Flex blocks 111, Strict blocks 101, restore at the cap is blocked, removal without a reason is blocked, switching to Strict over 100 is blocked, and a second user sees nothing.

### Functions and the API

Supabase publishes every function in `public` at `/rest/v1/rpc/<name>`, and Postgres lets everyone (`PUBLIC`) execute a new function by default. So every migration that adds a function in `public` also revokes `EXECUTE` from `public`, `anon` and `authenticated`, unless that function is meant to be an API endpoint. Triggers keep working after the revoke. If helper functions pile up, move them to a `private` schema the API doesn't expose.

## Sign-in

Passwordless email sign-in through Supabase Auth, with sign-ups off, so only accounts made in the dashboard can get in. `signInWithOtp` is called with `shouldCreateUser: false`, so the app itself never creates one either.

- **The link** uses the PKCE flow: the email carries a one-time code, and only the browser that asked for it can trade it for a session. That's the normal path on a computer.
- **The code** is for the iPhone home-screen app. iOS gives a home-screen app its own storage, separate from Safari, and email links open in Safari. So a link would sign in Safari, not the app. Typing the emailed code into the app signs in the app itself. This needs `{{ .Token }}` in the Magic Link email template (see `docs/runbooks/auth-setup.md`). Auth email is sent through Resend; see [`ARCHITECTURE.md`](ARCHITECTURE.md).
- **Staying signed in:** supabase-js keeps the session in `localStorage` and renews the short-lived access token in the background, so you sign in once per device.

### Table grants

This project doesn't give new tables to the API roles automatically. Each migration that adds a table the app uses also grants `authenticated` exactly what the app does with it. Today that's read, add, and edit the detail columns of `items`, set `removed_at` and `exit_reason` to remove one, and set `closet_settings.mode` (column grants, so the photo column, the 100 and the +10 stay locked). RLS then limits it to your own rows.

## Closet grid

The home screen after sign-in. The counter reads `closet_status` (used, limit, mode, hard cap). The grid reads your active `items`, newest first, and signs every photo path in one request.

- **Counter:** shows used against 100, with a Strict / Flex switch under it.
- **Switching to Strict** while over 100 is refused by a trigger ("Too many hangers for Strict. Remove 4 first."), since Strict is a hard 100.
- **Over 100 (Flex):** a yellow banner stays pinned to the top, and a full-screen nag shows each time the app opens (a cold start, or back after 30 seconds away).
- **At the hard cap:** the add buttons give way to the database's message, "Closet is full. Trade something out first.", and **Remove an item**.
- **Remove an item:** the next tile you tap opens straight to how it left.
- **No items yet:** there's no `closet_settings` row until the first item, so the app falls back to Flex and 110.
- **Photo links** last an hour. The app refetches when it comes back to the foreground, so a home screen app left open gets fresh links.

## Item detail

Tap a hanger in the grid to open its photo and details on a full-screen sheet.

- **Fields:** name, brand, color, US size, condition, rough date and notes. All optional. Kept minimal on purpose: Notes catches the rest.
- **Rough date:** the form takes a month and year and stores the 1st of that month.
- **Saving:** only changed fields are sent, and blank is stored as null. Close asks before throwing away unsaved changes.
- **Dropdowns:** US size and color have an "Other…" box for anything off the list. Condition is New, Used but good or Falling apart, so worn pieces can be flagged for replacement later (Phase 4, #30).
- **Removing:** **Remove from closet** at the bottom asks how it left (donated, sold, traded, gifted or trashed). Picking one is the confirmation. The row stays for history and the counter drops by one.

## Photos

Photos go to the private `item-photos` bucket under `<user id>/<uuid>.jpg`. Storage policies only allow you to read, write or delete inside your own folder. The app shrinks each photo in the browser before upload and loads them back with short-lived signed URLs.

**Open item:** iOS's "lift subject from background" is not available to web apps. For now you can lift the subject in Photos before upload, or skip it. A browser-side background remover, or the native app later, can add it.

## Capture first, enrich later

The biggest risk is data entry, not code. 100 items at 3 minutes each is about 5 hours, and most people quit around item 30. So adding is split like a queue:

- **Capture** is fast: one photo is one hanger.
- **Enrich** happens later, from the couch: brand, size, color and the rest.

## How changes ship

Every change goes through a pull request you review, like Terraform plan and apply, or Argo CD syncing a cluster from Git.

| Change | On the PR | On merge to main |
| --- | --- | --- |
| App code (`web/`) | CI lints and builds | Pages deploy, run from the Actions tab for now |
| Database (`supabase/migrations/`) | Dry run lists the migrations that would apply | `supabase db push` applies them |

Migrations are append-only: fix forward with a new file, never edit one that has run.

## Environments

| Environment | Database | App |
| --- | --- | --- |
| Local | Your Supabase project, or `supabase start` if Docker is running | `npm run dev` in `web/` |
| Prod | Your Supabase project | GitHub Pages |

Keys: the Supabase URL and anon key are safe in the browser because RLS decides what they can do. The `service_role` key never goes in this repo or the app.

## Where it can go later

None of this is built now. It's here so today's choices don't block it.

1. **Native iOS.** A SwiftUI app talking to the same Supabase backend, for the native camera, subject lifting and widgets. The schema and rules don't change, only the client.
2. **Other stores.** Google Play and the App Store, plus the web app. That could be the same PWA, a cross-platform shell around it, or native clients, if it picks up.
3. **Scale-out.** Only on real traction (see ADR 0004): Supabase's paid tiers first, then either AWS (RDS Postgres, S3, CloudFront, Cognito or keep Supabase Auth), or self-hosting Supabase on your own k3s cluster. Because the schema is plain Postgres migrations and the client talks to standard APIs, the move is a data migration, not a rewrite.

4. **Monetization, maybe.** If it ever charges, paid features need accounts, billing and per-user limits. Those sit on today's per-user RLS model, so nothing now needs to change for it.

### Final form: avatar and smart outfits

The long-term goal is a 3D avatar you dress from your own closet, with outfit picks from weather and events, and a history of what you wore. Two things in today's design keep that door open:

- Every item keeps a stable id and its row stays when it leaves, so a future `wears` table (item or outfit, date) can point at items without breaking history.
- Photos are stored per item, which is the raw material for any later 2D-to-3D garment step.

Trip packing, the stylist and upgrade suggestions all build on the same base: categories, outfits and wear history. None of them needs its own copy of the closet. A trip would be one more table (dates, place) that outfits point at. The stylist and upgrade suggestions read the closet and outfits and write nothing back, and anything that suggests buying is checked against the cap, the same rule the database already enforces.

## Decisions

Architecture decisions are recorded in [`docs/adr/`](adr/). Add a new one when a choice would be hard to undo.
