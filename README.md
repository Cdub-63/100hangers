# 100 Hangers

A minimalist wardrobe app built around one rule: you own 100 hangers, and that's it. Add a piece with a single photo. Want something new? Trade something out. The app nags you while you're over, and the database won't let you past the cap.

Personal project, built for one closet first.

## How it's built

- **App:** React + TypeScript, built with Vite, installable on an iPhone home screen as a PWA ([`web/`](web/))
- **Backend:** Supabase (Postgres, Auth, Storage), with the schema and the cap rules in migrations ([`supabase/`](supabase/))
- **Everything in code:** CI and deploy in [`.github/workflows/`](.github/workflows/), the task board in [`.github/backlog.json`](.github/backlog.json)

Read [`docs/DESIGN.md`](docs/DESIGN.md) for how it all fits together and [`docs/ROADMAP.md`](docs/ROADMAP.md) for what's next.

## Run it locally

```bash
cd web
npm install
cp .env.example .env.local   # add your Supabase URL and anon key
npm run dev
```

Database changes ship GitOps style: add a migration in `supabase/migrations/`, open a PR, and the `Database migrations` workflow shows a dry run. Merging to main applies it. See [`docs/adr/0003-gitops-for-the-database.md`](docs/adr/0003-gitops-for-the-database.md).

## The rules

- One hanger per item. A suit counts as one.
- A photo is all it takes to add an item.
- **Strict:** 100, hard stop. **Flex:** up to 110, with a nag the whole time you're over 100.
- Every item that leaves is logged: donated, sold, traded, gifted or trashed.
