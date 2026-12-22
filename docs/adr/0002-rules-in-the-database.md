# 0002: Supabase backend, with the cap enforced in Postgres

- Status: accepted
- Date: 2026-12-22

## Context

The 100-hanger cap is the product. If only the app enforced it, any bug, second client or direct API call could get around it.

## Decision

Use Supabase (managed Postgres, Auth, Storage). Enforce the cap with a trigger, require an exit reason with a check constraint, and protect every table and the photo bucket with Row Level Security. All of it lives in `supabase/migrations/`.

## Consequences

- Every client, web or native, gets the same rules for free.
- The database must stay plain Postgres so it can move to RDS or self-hosted Supabase on k3s later.
- Schema changes go through migrations and PRs, never the dashboard.
