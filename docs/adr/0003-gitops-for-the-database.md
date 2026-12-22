# 0003: Database changes ship through GitHub, not the dashboard

- Status: proposed
- Date: 2026-12-22

## Context

The init migration was pasted into the Supabase SQL Editor by hand. That works once, but nothing records what ran, nobody reviews it first, and the repo and the database can drift apart.

## Decision

Every database change is a new file in `supabase/migrations/`, opened as a pull request. The `Database migrations` workflow does a dry run on the PR (the plan) and applies it with `supabase db push` on merge to main (the apply). Supabase records each applied version in `supabase_migrations.schema_migrations`, so a migration never runs twice.

## Consequences

- Review happens on the PR; merging is the deploy.
- Migrations are append-only. To change something, add a new migration rather than editing an old one.
- The workflow holds a Supabase access token and the database password as repo secrets.
- A migration applied by hand must be marked applied once (`migration repair`) or the workflow will try to run it again.
