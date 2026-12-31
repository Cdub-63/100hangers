-- Drop items.modifications (#10 follow-up).
--
-- Why: Notes already covers "hemmed" or "taken in", so a second free-text box was
-- just one more field to skip. No row had a value when this was written, so nothing is lost.
-- Dropping the column also drops its column-level UPDATE grant from the #10 migration.

alter table public.items drop column modifications;
