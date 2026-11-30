-- 00114: the open share link is gone (decision #81): parents read the stats in
-- OurTrip only.
drop function if exists public.kids_report(text);
alter table kids_progress.access drop column if exists view_hash;
