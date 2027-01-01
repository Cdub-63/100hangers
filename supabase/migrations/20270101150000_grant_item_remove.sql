-- Let the signed-in app remove an item and log how it left (#11).
--
-- The #10 migration kept these two columns locked. This opens them, and nothing else.
-- The rules were already in the database from day one:
-- - items_exit_logged: removed_at and exit_reason go together, so every exit has a reason.
-- - exit_reason is an enum: donated, sold, traded, gifted or trashed.
-- - enforce_hanger_cap: bringing a removed item back still has to fit under the cap.
-- The row stays after removal, so you keep a history of what left and how.

grant update (removed_at, exit_reason) on public.items to authenticated;
