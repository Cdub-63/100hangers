# Supabase

This directory holds the local configuration for your Supabase project, along with the migrations, functions, and seed data you add over time. Commit it to version control, but leave out local CLI state such as `.temp/` and any file with secrets, like `functions/.env`.

Run `supabase --help` to see what the CLI can do, or read the [local development guide](https://supabase.com/docs/guides/local-development).

[Supabase](https://supabase.com) is an open source Postgres development platform.

## Tests

`tests/` holds pgTAP tests. `cap_test.sql` proves the hanger cap: Flex stops at 110, Strict at 100, every exit is logged, and nobody sees another closet.

Run them locally with Docker running:

```sh
supabase start
supabase test db
```

CI runs the same two commands on every PR that touches `supabase/` (see `.github/workflows/db-test.yml`). That stack is local to the runner, so it never touches the real project.
