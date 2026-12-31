-- Trim items down to the fields you actually use, and add condition (#10 follow-up).
--
-- Why: you want the app very minimal. Brand covers "where from", US size covers size,
-- and Notes covers alterations or anything else. No row had a value in any of these
-- three columns when this was written, so nothing is lost. A field can come back
-- with a new migration when it's needed.
-- Dropping a column also drops its column-level UPDATE grant from the #10 migration.

alter table public.items
  drop column tag_size,
  drop column source,
  drop column modifications;

-- Add condition: how worn an item is, so worn-out pieces can be flagged for replacement
-- later (Phase 4 and the upgrade suggestions epic #30). Optional, blank until you set it.
-- A check constraint rather than an enum, so changing the list later is one migration line.
alter table public.items
  add column condition text
    constraint items_condition_valid check (condition in ('new', 'good', 'falling_apart'));

comment on column public.items.condition is
  'new = New, good = Used but good, falling_apart = Falling apart. Null = not set.';

grant update (condition) on public.items to authenticated;
