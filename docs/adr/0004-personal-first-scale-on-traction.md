# 0004: Personal first, scale only on traction

- Status: proposed
- Date: 2026-12-24

## Context

100 Hangers is built for one person's closet. The long-term hope is bigger: an avatar you dress from your real closet (Phase 6), apps on the App Store and Google Play plus a web app, and maybe a paid tier. The owner is a platform engineer, so scaling the infrastructure would also be worth learning from, but only when there's a real reason.

## Decision

- Build for one user until the app is something he uses every week.
- Keep the infrastructure simple: Supabase plus a static PWA, everything in code (ADRs 0001 to 0003).
- Scale out only on real traction. The first step is Supabase's paid tiers. After that, AWS (RDS, S3, CloudFront) or self-hosting on his own k3s cluster, picked when the need is clear.
- Treat store releases and monetization as later stages that each start only when the one before gives a reason to.

## Consequences

- No time goes into infrastructure that one user doesn't need, so the time goes into the product.
- Today's choices have to stay portable: plain Postgres migrations, standard APIs, no Supabase-only features without a note on how they'd move.
- "Traction" isn't defined yet. Suggestion: write down the signal that would start the scale-out work, like a number of weekly users or a cost or latency limit, the first time someone other than the owner uses the app.
