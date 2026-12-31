-- Proves the hanger cap. Runs with `supabase test db` (pgTAP).
--
-- Think of it as a smoke test for an admission controller: we send the API the
-- requests a real user would, and check which ones the database lets through.
-- Everything runs inside one transaction that rolls back at the end, so the
-- test users and their 210 items never stick around.

begin;
create extension if not exists pgtap with schema extensions;
select plan(13);

-- Two throwaway users: one on Flex (110 max), one on Strict (100 max).
insert into auth.users (id, email) values
  ('11111111-1111-1111-1111-111111111111', 'flex@test.local'),
  ('22222222-2222-2222-2222-222222222222', 'strict@test.local');

-- Removing an item ships with #11, which will grant these two columns for real.
-- Until then, grant them inside this test only (it rolls back), so the exit rules
-- below are still proven as the app would hit them.
grant update (removed_at, exit_reason) on public.items to authenticated;

-- From here on we are the app: the `authenticated` role, so RLS applies.
set local role authenticated;

-- ===========================================================================
-- Flex user
-- ===========================================================================
set local request.jwt.claims = '{"sub":"11111111-1111-1111-1111-111111111111","role":"authenticated"}';

select lives_ok(
  $$ insert into public.items (photo_path)
     values ('11111111-1111-1111-1111-111111111111/first.jpg') $$,
  'A photo is all it takes to add an item');

select results_eq(
  $$ select mode::text, hard_cap from public.closet_status $$,
  $$ values ('flex', 110) $$,
  'First item sets up Flex mode with a 110 hanger cap');

select lives_ok(
  $$ insert into public.items (photo_path)
     select '11111111-1111-1111-1111-111111111111/' || g || '.jpg'
     from generate_series(2, 110) g $$,
  'Flex allows hangers 2 through 110');

select is(
  (select hangers_used from public.closet_status), 110,
  'Closet holds 110 hangers');

select throws_ok(
  $$ insert into public.items (photo_path)
     values ('11111111-1111-1111-1111-111111111111/111.jpg') $$,
  'P0001', 'Closet is full. Trade something out first.',
  'Flex blocks hanger 111');

select is(
  (select hangers_used from public.closet_status), 110,
  'The blocked add left nothing behind');

-- Taking something out must say how it left.
select throws_ok(
  $$ update public.items set removed_at = now()
     where photo_path = '11111111-1111-1111-1111-111111111111/first.jpg' $$,
  '23514', null,
  'Removing an item without an exit reason is rejected');

select results_eq(
  $$ update public.items set removed_at = now(), exit_reason = 'donated'
     where photo_path = '11111111-1111-1111-1111-111111111111/first.jpg'
     returning exit_reason::text $$,
  $$ values ('donated') $$,
  'Removing an item with an exit reason works');

select lives_ok(
  $$ insert into public.items (photo_path)
     values ('11111111-1111-1111-1111-111111111111/swap.jpg') $$,
  'The freed hanger can take a new item (one in, one out)');

select throws_ok(
  $$ update public.items set removed_at = null, exit_reason = null
     where photo_path = '11111111-1111-1111-1111-111111111111/first.jpg' $$,
  'P0001', 'Closet is full. Trade something out first.',
  'Bringing a removed item back is blocked when the closet is full');

-- ===========================================================================
-- Strict user
-- ===========================================================================
set local request.jwt.claims = '{"sub":"22222222-2222-2222-2222-222222222222","role":"authenticated"}';

insert into public.closet_settings (mode) values ('strict');

select lives_ok(
  $$ insert into public.items (photo_path)
     select '22222222-2222-2222-2222-222222222222/' || g || '.jpg'
     from generate_series(1, 100) g $$,
  'Strict allows hangers 1 through 100');

select throws_ok(
  $$ insert into public.items (photo_path)
     values ('22222222-2222-2222-2222-222222222222/101.jpg') $$,
  'P0001', 'Closet is full. Trade something out first.',
  'Strict blocks hanger 101');

-- ===========================================================================
-- Privacy: each closet is private
-- ===========================================================================
select is(
  (select count(*)::int from public.items
    where user_id = '11111111-1111-1111-1111-111111111111'),
  0,
  'The Strict user sees none of the Flex user''s items');

select * from finish();
rollback;
