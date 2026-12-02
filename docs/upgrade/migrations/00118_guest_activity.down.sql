-- rollback for 00118: no more visit log or guests' activity screen. Views,
-- likes, comments and messages are untouched (they were never moved).
select cron.unschedule('prune-guest-visits');
drop function if exists public.prune_guest_visits();
drop function if exists public.guest_activity(uuid, uuid);
drop function if exists public.record_guest_visit();
drop table if exists guest_visits;
