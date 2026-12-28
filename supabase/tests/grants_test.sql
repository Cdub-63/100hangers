-- Proves the signed-in app can read what the closet grid needs.
-- Runs with `supabase test db` (pgTAP), inside a transaction that rolls back.

begin;
create extension if not exists pgtap with schema extensions;
select plan(3);

select ok(has_table_privilege('authenticated', 'public.items', 'select'),
  'Signed-in users can read items (RLS still limits rows to their own)');
select ok(has_table_privilege('authenticated', 'public.closet_settings', 'select'),
  'Signed-in users can read closet_settings (closet_status reads it as them)');
select ok(has_table_privilege('authenticated', 'public.closet_status', 'select'),
  'Signed-in users can read the closet_status counter');

select * from finish();
rollback;
