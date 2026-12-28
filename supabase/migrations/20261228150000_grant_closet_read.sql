-- Let the signed-in app read the closet.
--
-- This project doesn't hand new tables to the API roles automatically, so `authenticated`
-- had no SELECT on anything in public. RLS decides which rows you see, but the role
-- still needs the table grant first, like a firewall rule (grant) in front of an ACL (RLS).
--
-- Read only, and only for signed-in users. Adding items (#8) grants INSERT on items.
-- closet_settings needs SELECT because closet_status is security_invoker: the view
-- reads its tables as you.

grant select on public.items to authenticated;
grant select on public.closet_settings to authenticated;
grant select on public.closet_status to authenticated;
