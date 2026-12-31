-- Proves the signed-in app has the grants the closet needs.
-- Runs with `supabase test db` (pgTAP), inside a transaction that rolls back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(10);

select ok(has_table_privilege('authenticated', 'public.items', 'select'),
  'Signed-in users can read items (RLS still limits rows to their own)');
select ok(has_table_privilege('authenticated', 'public.closet_settings', 'select'),
  'Signed-in users can read closet_settings (closet_status reads it as them)');
select ok(has_table_privilege('authenticated', 'public.closet_status', 'select'),
  'Signed-in users can read the closet_status counter');
select ok(has_table_privilege('authenticated', 'public.items', 'insert'),
  'Signed-in users can add items (RLS and the cap trigger still apply)');
select ok(has_column_privilege('authenticated', 'public.items', 'brand', 'update'),
  'Signed-in users can edit an item''s details');
select ok(has_column_privilege('authenticated', 'public.items', 'condition', 'update'),
  'Signed-in users can set an item''s condition');
select col_has_check('public', 'items', 'condition',
  'Condition only takes New, Used but good or Falling apart');
select ok(not has_column_privilege('authenticated', 'public.items', 'photo_path', 'update'),
  'Signed-in users cannot repoint an item''s photo');
select ok(not has_column_privilege('authenticated', 'public.items', 'removed_at', 'update'),
  'Signed-in users cannot remove an item yet (that ships with #11)');
select is(
  (select allowed_mime_types from storage.buckets where id = 'item-photos'),
  array['image/jpeg'],
  'The photo bucket only takes JPEGs');

select * from finish();
rollback;
