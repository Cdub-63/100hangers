-- Let the signed-in app edit an item's details (#10).
--
-- A column grant, not a table grant: the app can change the details you type in,
-- and nothing else. photo_path, user_id and the removal columns stay read only from the
-- API, like a firewall rule that opens one port instead of the whole host.
-- Removing an item (#11) will grant removed_at and exit_reason when it ships.
-- RLS still limits updates to your own rows, and the updated_at trigger still stamps them.

-- Clear any table-wide UPDATE first. Prod has none, but a fresh local Supabase stack
-- grants it to the API roles by default, which would make the column grant meaningless.
revoke update on public.items from anon, authenticated;

grant update (name, brand, color, tag_size, us_size, source, acquired_on, modifications, notes)
  on public.items to authenticated;
