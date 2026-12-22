-- 100 Hangers: Phase 1 inventory schema.
--
-- Mental model: one row in `items` = one hanger. A suit is one row, so it is one hanger.
-- The database enforces the cap (like a Kubernetes ResourceQuota on the API server),
-- so no client, bug or future app can sneak past it. The UI only nags.

-- ---------------------------------------------------------------------------
-- Types
-- ---------------------------------------------------------------------------
create type public.closet_mode as enum ('strict', 'flex');
create type public.exit_reason as enum ('donated', 'sold', 'traded', 'gifted', 'trashed');

-- ---------------------------------------------------------------------------
-- Settings: one row per user
-- ---------------------------------------------------------------------------
create table public.closet_settings (
  user_id       uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  mode          public.closet_mode not null default 'flex',
  hanger_limit  int not null default 100 check (hanger_limit = 100),          -- the rule is the product
  flex_overflow int not null default 10 check (flex_overflow between 0 and 10),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);

comment on table public.closet_settings is
  'Per-user cap settings. Strict = 100 hard. Flex = 100 + flex_overflow (110 max), nagging above 100.';

-- ---------------------------------------------------------------------------
-- Items: a photo is the only required field. Everything else is enriched later.
-- ---------------------------------------------------------------------------
create table public.items (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  photo_path    text not null,            -- object path in the item-photos bucket: <user_id>/<file>
  name          text,
  brand         text,
  color         text,
  tag_size      text,                     -- exactly as printed, e.g. "5" or "M" or "50"
  us_size       text,                     -- US equivalent for comparing, e.g. "L"
  source        text,                     -- where it came from
  acquired_on   date,                     -- rough date is fine
  modifications text,
  notes         text,
  removed_at    timestamptz,              -- null = still on a hanger
  exit_reason   public.exit_reason,       -- how it left: every exit is logged
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint items_exit_logged check ((removed_at is null) = (exit_reason is null))
);

create index items_user_active_idx on public.items (user_id) where removed_at is null;

comment on table public.items is 'One row = one hanger. Removed items keep their row with an exit_reason.';

-- ---------------------------------------------------------------------------
-- Helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger closet_settings_updated_at before update on public.closet_settings
  for each row execute function public.set_updated_at();
create trigger items_updated_at before update on public.items
  for each row execute function public.set_updated_at();

-- Active hangers for the calling user. The app reads this for the "57 / 100" counter.
create or replace view public.closet_status
with (security_invoker = true)
as
select
  s.user_id,
  s.mode,
  s.hanger_limit,
  case s.mode when 'strict' then s.hanger_limit else s.hanger_limit + s.flex_overflow end as hard_cap,
  (select count(*) from public.items i where i.user_id = s.user_id and i.removed_at is null)::int as hangers_used
from public.closet_settings s;

-- ---------------------------------------------------------------------------
-- The cap. Runs on insert, and on update when a removed item comes back.
-- ---------------------------------------------------------------------------
create or replace function public.enforce_hanger_cap()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_mode     public.closet_mode;
  v_limit    int;
  v_overflow int;
  v_cap      int;
  v_used     int;
begin
  -- Only adding a hanger can break the cap.
  if new.removed_at is not null then
    return new;
  end if;
  if tg_op = 'UPDATE' and old.removed_at is null then
    return new;
  end if;

  -- Serialize adds per user so two fast captures can't both squeeze in at 100.
  perform pg_advisory_xact_lock(hashtextextended(new.user_id::text, 0));

  select mode, hanger_limit, flex_overflow
    into v_mode, v_limit, v_overflow
    from public.closet_settings
   where user_id = new.user_id;

  if not found then
    -- First item: create settings with the defaults (Flex, +10).
    insert into public.closet_settings (user_id) values (new.user_id)
      on conflict (user_id) do nothing;
    v_mode := 'flex'; v_limit := 100; v_overflow := 10;
  end if;

  v_cap := case v_mode when 'strict' then v_limit else v_limit + v_overflow end;

  select count(*) into v_used
    from public.items
   where user_id = new.user_id and removed_at is null and id <> new.id;

  if v_used >= v_cap then
    raise exception 'Closet is full. Trade something out first.'
      using errcode = 'P0001',
            detail  = format('%s of %s hangers used (%s mode).', v_used, v_cap, v_mode),
            hint    = 'Remove an item, with how it left, before adding a new one.';
  end if;

  return new;
end;
$$;

create trigger items_enforce_cap
  before insert or update of removed_at on public.items
  for each row execute function public.enforce_hanger_cap();

-- ---------------------------------------------------------------------------
-- Row Level Security: only you can see or change your closet.
-- ---------------------------------------------------------------------------
alter table public.closet_settings enable row level security;
alter table public.items enable row level security;

create policy "own settings" on public.closet_settings
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

create policy "own items" on public.items
  for all to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- Photo storage: private bucket, one folder per user.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public)
values ('item-photos', 'item-photos', false)
on conflict (id) do nothing;

create policy "own photos read" on storage.objects
  for select to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own photos write" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "own photos delete" on storage.objects
  for delete to authenticated
  using (bucket_id = 'item-photos' and (storage.foldername(name))[1] = (select auth.uid())::text);
