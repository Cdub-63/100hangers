-- Let the signed-in app switch between Strict and Flex (#12).
--
-- Column grants again: the app can set `mode` and nothing else. hanger_limit and
-- flex_overflow stay locked, so the 100 and the +10 can't be changed from the API.
-- Insert is granted too, for the rare case there's no settings row yet (no items).

-- A fresh local Supabase stack grants the API roles the whole table by default.
-- Prod has none of this, but clear it so the column grants below are what counts.
revoke insert, update, delete on public.closet_settings from anon, authenticated;

grant insert (mode), update (mode) on public.closet_settings to authenticated;

-- Strict means 100 hard. Switching to it while holding 104 would leave you over a cap
-- that's supposed to be hard, so the database refuses until you're back at 100.
-- Same per-user lock as the cap trigger, so a switch and an add can't race past each other.
create or replace function public.enforce_strict_switch()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_used int;
begin
  if new.mode <> 'strict' then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.mode = 'strict' then
    return new;
  end if;

  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select count(*) into v_used
    from public.items
   where user_id = new.user_id and removed_at is null;

  if v_used > new.hanger_limit then
    raise exception 'Too many hangers for Strict. Remove % first.', v_used - new.hanger_limit
      using errcode = 'P0001',
            detail  = format('%s of %s hangers used.', v_used, new.hanger_limit),
            hint    = 'Get back to 100, then switch to Strict.';
  end if;

  return new;
end;
$$;

revoke execute on function public.enforce_strict_switch() from public, anon, authenticated;

create trigger closet_settings_strict_switch
  before insert or update of mode on public.closet_settings
  for each row execute function public.enforce_strict_switch();
