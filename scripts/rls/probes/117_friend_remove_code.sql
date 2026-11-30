-- 00117: parents remove a code nobody used once it expired or was cancelled.
-- A waiting code, a used link, another trip's code: never. Nobody else at all.
begin;
\i scripts/rls/seed.sql

insert into friend_links (id, trip_id, kid_member_id, member_id, friend_name, code_hash, expires_at, used_at, revoked_at, created_by) values
  ('00000000-0000-0000-0000-000000117001', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2',
   null, 'Expired', 'h1', now() - interval '1 minute', null, null, '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000117002', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2',
   null, 'Cancelled', 'h2', now() + interval '1 hour', null, now(), '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000117003', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2',
   null, 'Waiting', 'h3', now() + interval '1 hour', null, null, '00000000-0000-0000-0000-0000000000b1'),
  ('00000000-0000-0000-0000-000000117004', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2',
   null, 'UsedOld', 'h4', now() - interval '1 day', now() - interval '2 days', now(), '00000000-0000-0000-0000-0000000000b1');

set local role authenticated;

select rls.as_kid();
select rls.check('kid cannot remove a code', not public.friend_remove_code('00000000-0000-0000-0000-000000117001'));
select rls.as_guest();
select rls.check('guest cannot remove a code', not public.friend_remove_code('00000000-0000-0000-0000-000000117001'));
select rls.as_outsider();
select rls.check('outsider cannot remove a code', not public.friend_remove_code('00000000-0000-0000-0000-000000117001'));

select rls.as_owner();
select rls.check('owner cannot remove a waiting code', not public.friend_remove_code('00000000-0000-0000-0000-000000117003'));
select rls.check('owner cannot remove a used link', not public.friend_remove_code('00000000-0000-0000-0000-000000117004'));
select rls.check('owner removes an expired code', public.friend_remove_code('00000000-0000-0000-0000-000000117001'));
select rls.check('owner removes a cancelled code', public.friend_remove_code('00000000-0000-0000-0000-000000117002'));
select rls.check('two left on the list', (select count(*) = 2 from friend_links));
reset role;

set local role anon;
do $$ begin
  perform public.friend_remove_code('00000000-0000-0000-0000-000000117003');
  raise exception 'FAIL  anon could call friend_remove_code';
exception when insufficient_privilege then raise notice 'PASS  anon cannot call friend_remove_code';
end $$;
reset role;

rollback;
