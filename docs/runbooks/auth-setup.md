# Runbook: turn on sign-in (issue #2)

## Why

The database already locks every row to its owner with Row Level Security. Sign-in is what gives you an owner. With one user, the right shape is a closed allowlist: you create your own account, then close sign-ups, the same way you'd add one IAM user and deny the rest.

Closing sign-ups isn't what protects your data, since RLS already does. It stops strangers from creating accounts and filling your free-tier storage.

## Where each setting lives

| Setting | Local (`supabase start`) | Your Supabase project |
| --- | --- | --- |
| Site URL and redirect URLs | `supabase/config.jsonc` (this PR) | Dashboard, steps below |
| Email sign-in on | `config.jsonc` (on by default) | Dashboard, on by default |
| New sign-ups | `config.jsonc` (left on for local testing) | Dashboard, turned off in step 4 |

For now the project's auth settings are set in the dashboard. Moving them into code is the follow-up at the end.

## Steps (dashboard, about 5 minutes)

1. **Authentication > Sign In / Providers > Email:** check that Email is enabled. Leave "Confirm email" on.
2. **Authentication > URL Configuration:** set Site URL to `http://localhost:5173`, and add `http://localhost:5173` under Redirect URLs. Once the Pages deploy (issue #5) is live, add its URL too, like `https://cdub-63.github.io/100hangers/`.
3. **Authentication > Users > Add user > Create new user:** your email, a password from 1Password, and "Auto Confirm User" checked.
4. **Authentication > Sign In / Providers:** turn off **Allow new users to sign up**.

## Done when

You appear under Authentication > Users, and sign-ups are off.

## Follow-up: auth config as code

`supabase config push` can apply the auth settings from `config.jsonc` to the project, like `terraform apply` for auth. It isn't wired into CI yet, for two reasons:

- `config.jsonc` holds local values (localhost URLs, sign-ups on). Pushing it as is would put those on the project. It needs a per-project override first.
- The CI token only has Database access. Pushing auth config needs an Auth permission added to the token.

That's worth its own small issue once the app has a real URL.
