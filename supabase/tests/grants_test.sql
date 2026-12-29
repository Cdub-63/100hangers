-- Proves the signed-in app has the grants the closet needs.
-- Runs with `supabase test db` (pgTAP), inside a transaction that rolls back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(5);

select ok(has_table_privilege('authenticated', 'public.items', 'select'),
  'Signed-in users can read items (RLS still limits rows to their own)');
select ok(has_table_privilege('authenticated', 'public.closet_settings', 'select'),
  'Signed-in users can read closet_settings (closet_status reads it as them)');
select ok(has_table_privilege('authenticated', 'public.closet_status', 'select'),
  'Signed-in users can read the closet_status counter');
select ok(has_table_privilege('authenticated', 'public.items', 'insert'),
  'Signed-in users can add items (RLS and the cap trigger still apply)');
select is(
  (select allowed_mime_types from storage.buckets where id = 'item-photos'),
  array['image/jpeg'],
  'The photo bucket only takes JPEGs');

select * from finish();
rollback;
