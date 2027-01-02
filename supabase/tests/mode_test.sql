-- Proves the Strict / Flex switch. Runs with `supabase test db` (pgTAP), inside a
-- transaction that rolls back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(7);

select ok(has_column_privilege('authenticated', 'public.closet_settings', 'mode', 'update'),
  'Signed-in users can switch between Strict and Flex');
select ok(not has_column_privilege('authenticated', 'public.closet_settings', 'hanger_limit', 'update')
  and not has_column_privilege('authenticated', 'public.closet_settings', 'flex_overflow', 'update'),
  'Signed-in users cannot change the 100 or the +10');

insert into auth.users (id, email) values
  ('33333333-3333-3333-3333-333333333333', 'switch@test.local');

set local role authenticated;
set local request.jwt.claims = '{"sub":"33333333-3333-3333-3333-333333333333","role":"authenticated"}';

-- 104 hangers in Flex.
insert into public.items (photo_path)
  select '33333333-3333-3333-3333-333333333333/' || g || '.jpg'
  from generate_series(1, 104) g;

select throws_ok(
  $$ update public.closet_settings set mode = 'strict' $$,
  'P0001', 'Too many hangers for Strict. Remove 4 first.',
  'Switching to Strict over 100 is blocked');

select is((select mode::text from public.closet_status), 'flex',
  'The blocked switch left you in Flex');

-- Trade four out, back to 100.
update public.items set removed_at = now(), exit_reason = 'donated'
 where photo_path in (select '33333333-3333-3333-3333-333333333333/' || g || '.jpg'
                        from generate_series(1, 4) g);

select lives_ok(
  $$ update public.closet_settings set mode = 'strict' $$,
  'Switching to Strict at 100 works');

select throws_ok(
  $$ insert into public.items (photo_path)
     values ('33333333-3333-3333-3333-333333333333/101.jpg') $$,
  'P0001', 'Closet is full. Trade something out first.',
  'After the switch, Strict blocks hanger 101');

select lives_ok(
  $$ update public.closet_settings set mode = 'flex' $$,
  'Switching back to Flex always works');

select * from finish();
rollback;
