-- 00122: a kid's chat with a guest already on the trip (a grandparent). Only a
-- parent opens it; the guest keeps signing in with no tablet; each kid reads
-- only their own chat; closing never removes the guest.
begin;
\i scripts/rls/seed.sql

-- a second kid, and a friend made by a code (who may not get a guest chat)
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-000000012201', 'k2-122@probe.test'),
  ('00000000-0000-0000-0000-000000012202', 'kid-f122@kids.ourtrip.app');
insert into members (id, trip_id, auth_user_id, display_name, role) values
  ('00000000-0000-0000-0000-0000000122b7', '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-000000012201', 'Kid2', 'kid');
insert into kid_devices (member_id, device_token_hash, pin_hash, approved_by) values
  ('00000000-0000-0000-0000-0000000122b7', 'k2-122', 'x', '00000000-0000-0000-0000-0000000000b1');
insert into friend_links (id, trip_id, kid_member_id, friend_name, code_hash, expires_at, created_by) values
  ('00000000-0000-0000-0000-000000122001', '00000000-0000-0000-0000-0000000000a1',
   '00000000-0000-0000-0000-0000000000b2', 'Noa', 'hash-122', now() + interval '1 hour', '00000000-0000-0000-0000-0000000000b1');
select rls.check('friend connected', public.friend_redeem('hash-122', '00000000-0000-0000-0000-0000000122f1',
  '00000000-0000-0000-0000-000000012202', 'kid-f122@kids.ourtrip.app', 't122', 'p') = 'Noa');

create or replace function rls.as_kid2() returns void language sql as $$
  select set_config('request.jwt.claims', '{"sub":"00000000-0000-0000-0000-000000012201","role":"authenticated"}', true) $$;
grant execute on all functions in schema rls to anon, authenticated;

set local role authenticated;

-- nobody but a parent opens a guest chat
select rls.as_guest();
select rls.check('guest cannot open a chat for themselves', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b2') is null);
select rls.as_kid();
select rls.check('kid cannot open a guest chat', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b2') is null);
select rls.as_anon();
select rls.check('outsider cannot open a guest chat', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b2') is null);

-- the parent: only a live guest, only a real kid
select rls.as_owner();
select rls.check('not with a removed guest', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b4', '00000000-0000-0000-0000-0000000000b2') is null);
select rls.check('not with a kid''s friend', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000122f1', '00000000-0000-0000-0000-0000000000b2') is null);
select rls.check('not with a parent as the guest', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b1', '00000000-0000-0000-0000-0000000000b2') is null);
select rls.check('not with a guest as the kid', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b3') is null);
create temp table g1 on commit drop as
  select public.guest_chat_open('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b2') as id;
create temp table g2 on commit drop as
  select public.guest_chat_open('00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000122b7') as id;
grant select on g1, g2 to authenticated;
select rls.check('two chats opened', (select id is not null from g1) and (select id is not null from g2));
select rls.check('opening again returns the same chat', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b2') = (select id from g1));
select rls.check('marked as a guest chat, named after the guest',
  (select bool_and(via_guest) and min(friend_name) = 'Guest' from friend_links
    where id in ((select id from g1), (select id from g2))));

-- the guest: still a plain guest with no tablet, sees both chats, writes
select rls.as_guest();
select rls.check('guest still resolves with no device', public.current_member_id() = '00000000-0000-0000-0000-0000000000b3'
  and public.current_member_role() = 'guest');
select rls.check('guest sees two chats, one per kid',
  (select count(*) = 2 and count(distinct kid_name) = 2 from public.my_friend_channels()));
insert into friend_messages (link_id, trip_id, sender_id, body) values
  ((select id from g1), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b3', 'hi kid'),
  ((select id from g2), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b3', 'hi kid2');
select rls.check('guest still reads no documents', (select count(*) = 0 from documents));
select rls.check('guest still sees no friend_links', (select count(*) = 0 from friend_links));
do $$ begin
  insert into friend_messages (link_id, trip_id, sender_id, body) values
    ((select id from g1), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2', 'fake');
  raise exception 'FAIL  guest wrote as the kid';
exception when insufficient_privilege then raise notice 'PASS  guest cannot write as the kid';
end $$;

-- the removed guest has nothing
select rls.as_revoked();
select rls.check('removed guest: no chats', (select count(*) = 0 from public.my_friend_channels())
  and (select count(*) = 0 from friend_messages));

-- each kid reads only their own chat with the guest
select rls.as_kid();
select rls.check('kid reads only own guest chat',
  (select count(*) = 1 and min(body) = 'hi kid' from friend_messages where link_id in ((select id from g1), (select id from g2))));
insert into friend_messages (link_id, trip_id, sender_id, body) values
  ((select id from g1), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2', 'hi grandpa');
do $$ begin
  insert into friend_messages (link_id, trip_id, sender_id, body) values
    ((select id from g2), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b2', 'in');
  raise exception 'FAIL  kid wrote in the other kid''s guest chat';
exception when insufficient_privilege then raise notice 'PASS  kid cannot write in the other kid''s guest chat';
end $$;
select rls.as_kid2();
select rls.check('kid2 reads only own guest chat',
  (select count(*) = 1 and min(body) = 'hi kid2' from friend_messages));

-- the parents read everything, and the activity page does not call the guest a friend
select rls.as_owner();
select rls.check('parent reads all three', (select count(*) = 3 from friend_messages
  where link_id in ((select id from g1), (select id from g2))));
select rls.check('guest is not marked a friend on the activity page',
  (select bool_and(not (g->>'is_friend')::boolean) from jsonb_array_elements(
     public.guest_activity('00000000-0000-0000-0000-0000000000a1')->'guests') g
    where g->>'member_id' = '00000000-0000-0000-0000-0000000000b3'));

-- closing the last chat, or all of them, never removes the guest
select rls.check('close one chat', public.friend_close_chat((select id from g2)));
select rls.check('close all through the other', public.friend_revoke((select id from g1)));
select rls.check('every guest chat closed', (select count(*) = 2 and bool_and(revoked) from public.my_friend_channels()
  where link_id in ((select id from g1), (select id from g2))));
select rls.check('the friend''s chat is untouched',
  (select revoked_at is null from friend_links where id = '00000000-0000-0000-0000-000000122001'));
select rls.as_guest();
select rls.check('closed: guest still a member, no chat, no writing', public.current_member_id() is not null
  and public.active_guest_trip() is not null
  and (select count(*) = 0 from public.my_friend_channels()) and (select count(*) = 0 from friend_messages));
do $$ begin
  insert into friend_messages (link_id, trip_id, sender_id, body) values
    ((select id from g1), '00000000-0000-0000-0000-0000000000a1', '00000000-0000-0000-0000-0000000000b3', 'still?');
  raise exception 'FAIL  guest wrote in a closed chat';
exception when insufficient_privilege then raise notice 'PASS  no writing in a closed guest chat';
end $$;

-- opened again: a fresh chat
select rls.as_owner();
select rls.check('opened again as a new chat', public.guest_chat_open(
  '00000000-0000-0000-0000-0000000000b3', '00000000-0000-0000-0000-0000000000b2') <> (select id from g1));

reset role;
select rls.check('guest entry and devices untouched',
  (select revoked_at is null from guests_allowlist where email = 'guest@probe.test')
  and not exists (select 1 from kid_devices where member_id = '00000000-0000-0000-0000-0000000000b3'));

rollback;
