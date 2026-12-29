-- Let the signed-in app add a hanger (#8).
--
-- Same story as the read grant: the role needs the table grant, then RLS checks the row.
-- The "own items" policy's WITH CHECK means you can only insert rows for yourself, and the
-- cap trigger still blocks hanger 111. UPDATE (enrich, remove) comes with those issues.

grant insert on public.items to authenticated;

-- Photos: the app always uploads a shrunk JPEG, so the bucket refuses anything else
-- and anything over 5 MB. A guardrail for a bug or a stray upload, not a product rule.
update storage.buckets
   set file_size_limit = 5242880,
       allowed_mime_types = array['image/jpeg']
 where id = 'item-photos';
