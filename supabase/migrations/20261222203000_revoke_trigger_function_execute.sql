-- Lock down functions so the API can't call them directly.
--
-- Why: Supabase exposes every function in the `public` schema at /rest/v1/rpc/<name>,
-- and by default `anon` and `authenticated` can EXECUTE it. Our two functions are
-- trigger functions, so Postgres already refuses to run them outside a trigger.
-- The risk is close to zero, but least privilege says nobody should hold a grant
-- they don't need, and this clears Supabase's security advisor warning.
--
-- Triggers keep working: Postgres checks EXECUTE on a trigger function only when
-- the trigger is created, not each time it fires.

revoke execute on function public.enforce_hanger_cap() from public, anon, authenticated;
revoke execute on function public.set_updated_at() from public, anon, authenticated;

-- Note for future functions: Postgres grants EXECUTE to PUBLIC on every new function,
-- and that default can't be removed for just one schema. So each migration that adds
-- a function in `public` revokes it the same way, unless the function is meant to be
-- an API endpoint. Trigger and helper functions could also live in a schema the API
-- doesn't expose; see docs/DESIGN.md.
