-- 00118: a guest records only their own visit (opens <30 min apart are one);
-- kids, parents, revoked guests, outsiders and anon record nothing; nobody
-- writes guest_visits directly; only a parent reads visits and the
-- guest_activity() dashboard; visits older than 90 days are pruned.
begin;
\i scripts/rls/seed.sql

-- ---- guest: records their own visit, merged within 30 minutes
set local role authenticated; select rls.as_guest();
select public.record_guest_visit();
select public.record_guest_visit();
select rls.check('guest: cannot read visits back (not even their own)',
  (select count(*) from guest_visits) = 0);
do $$ begin
  insert into guest_visits (trip_id, member_id)
    values ('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b3');
  perform rls.check('guest: cannot insert a visit directly', false);
exception when insufficient_privilege then
  perform rls.check('guest: cannot insert a visit directly', true);
end $$;
select rls.check('guest: the dashboard returns nothing',
  public.guest_activity('00000000-0000-0000-0000-0000000000a1') is null);
reset role;

select rls.check('two opens in a row are one visit',
  (select count(*) from guest_visits where member_id = '00000000-0000-0000-0000-0000000000b3') = 1);

-- an open more than 30 minutes after the last one is a new visit
update guest_visits set started_at = now() - interval '2 hours', last_seen_at = now() - interval '1 hour';
set local role authenticated; select rls.as_guest();
select public.record_guest_visit();
reset role;
select rls.check('an open after 30 minutes is a new visit',
  (select count(*) from guest_visits where member_id = '00000000-0000-0000-0000-0000000000b3') = 2);

-- ---- others record nothing
set local role authenticated; select rls.as_kid();
select public.record_guest_visit();
select rls.check('kid: reads no visits', (select count(*) from guest_visits) = 0);
select rls.check('kid: the dashboard returns nothing',
  public.guest_activity('00000000-0000-0000-0000-0000000000a1') is null);
reset role;

set local role authenticated; select rls.as_owner();
select public.record_guest_visit();
reset role;

set local role authenticated; select rls.as_revoked();
select public.record_guest_visit();
select rls.check('revoked guest: the dashboard returns nothing',
  public.guest_activity('00000000-0000-0000-0000-0000000000a1') is null);
reset role;

set local role authenticated; select rls.as_outsider();
select public.record_guest_visit();
select rls.check('outsider: reads no visits', (select count(*) from guest_visits) = 0);
select rls.check('outsider: the dashboard returns nothing',
  public.guest_activity('00000000-0000-0000-0000-0000000000a1') is null);
reset role;

select rls.check('kid, parent, revoked guest and outsider recorded no visit',
  (select count(*) from guest_visits where member_id <> '00000000-0000-0000-0000-0000000000b3') = 0);

-- a preview (test) guest is never counted
update members set is_preview = true where id = '00000000-0000-0000-0000-0000000000b3';
set local role authenticated; select rls.as_guest();
select public.record_guest_visit();
reset role;
select rls.check('preview guest: records nothing',
  (select count(*) from guest_visits where member_id = '00000000-0000-0000-0000-0000000000b3') = 2);
update members set is_preview = false where id = '00000000-0000-0000-0000-0000000000b3';

set local role anon; select rls.as_anon();
do $$ begin
  perform public.record_guest_visit();
  perform rls.check('anon: cannot record', false);
exception when insufficient_privilege then
  perform rls.check('anon: cannot record', true);
end $$;
do $$ begin
  perform public.guest_activity('00000000-0000-0000-0000-0000000000a1');
  perform rls.check('anon: cannot call the dashboard', false);
exception when insufficient_privilege then
  perform rls.check('anon: cannot call the dashboard', true);
end $$;
reset role;

-- ---- parent: reads visits and the dashboard
insert into reactions (trip_id, member_id, photo_id, kind)
  select '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b3',
         '00000000-0000-0000-0000-0000000000c1', (enum_range(null::reaction_kind))[1];

set local role authenticated; select rls.as_owner();
select rls.check('parent: reads the guest''s visits', (select count(*) from guest_visits) = 2);
select rls.check('parent: the dashboard lists the active guest only',
  (select count(*) from jsonb_array_elements(public.guest_activity('00000000-0000-0000-0000-0000000000a1') -> 'guests')) = 1);
select rls.check('parent: the guest row counts visits and likes',
  (select (g ->> 'visits')::int = 2 and (g ->> 'likes')::int = 1
     from jsonb_array_elements(public.guest_activity('00000000-0000-0000-0000-0000000000a1') -> 'guests') g));
select rls.check('parent: the feed has the visits and the like',
  (select count(*) from jsonb_array_elements(public.guest_activity('00000000-0000-0000-0000-0000000000a1') -> 'events')) = 3);
select rls.check('parent: one guest''s feed is filtered to them',
  (select count(*) from jsonb_array_elements(
     public.guest_activity('00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2') -> 'events')) = 0);
do $$ begin
  delete from guest_visits;
  perform rls.check('parent: cannot delete visits', false);
exception when insufficient_privilege then
  perform rls.check('parent: cannot delete visits', true);
end $$;
do $$ begin
  perform public.prune_guest_visits();
  perform rls.check('parent: cannot call the prune', false);
exception when insufficient_privilege then
  perform rls.check('parent: cannot call the prune', true);
end $$;
reset role;

-- ---- 90 days
update guest_visits set started_at = now() - interval '91 days', last_seen_at = now() - interval '91 days'
 where id = (select id from guest_visits order by started_at limit 1);
select public.prune_guest_visits();
select rls.check('prune: a visit older than 90 days is deleted, a newer one kept',
  (select count(*) from guest_visits) = 1);
select rls.check('prune: the nightly job is scheduled',
  exists (select 1 from cron.job where jobname = 'prune-guest-visits'));

rollback;
