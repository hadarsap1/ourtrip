-- A kid's private chat with a guest who is already on the trip, such as a
-- grandparent (Hadar 05/12/2026, DECISIONS #91).
--
-- His answers: the same chat as with a friend (00110-00112) - the parents read
-- it and the kid and the guest are told so, a separate chat per kid, the same
-- pushes - but with no code and no tablet: a parent picks a guest who already
-- signs in (Google or magic link) and a kid on the friends screen.
--
--   * Still one friend_links row per chat, now marked via_guest. member_id is
--     the guest's own member row from the start, no code (as 00111's added
--     chats), and friend_name is the guest's name at the time.
--   * The guest keeps signing in as before, on any device: the friend
--     condition of current_member_id() (open chat + bound tablet) applies to
--     friends' rows only, so a chat never locks a guest out.
--   * Closing a guest's chat, or all of them, only closes chats: the guest
--     stays on the guest list. A guest who is removed from the list loses the
--     chats with everything else (my_friend_link_ids reads active_guest_trip).
--   * A kid's friend (made by a code) cannot get a guest chat; they get more
--     kids through friend_add_kid as before.
--
-- Rollback: docs/upgrade/migrations/00122_guest_kid_chat.down.sql.
-- Probe: scripts/rls/probes/122_guest_kid_chat.sql.

alter table friend_links add column via_guest boolean not null default false;

comment on column friend_links.via_guest is
  'A chat with a guest already on the trip (00122): no code, no tablet; '
  'closing it never removes the guest.';

-- the column grant of 00110 lists every readable column
grant select (via_guest) on friend_links to authenticated;

-- ============ who a caller is ============

-- 00111's body; the friend condition reads friends' chats only.
create or replace function public.current_member_id()
returns uuid
language sql stable security definer set search_path = public
as $$
  select m.id from members m
  where ((auth.uid() is not null and m.auth_user_id = auth.uid())
      or (nullif(auth.jwt()->>'member_id','') is not null
          and m.id = (auth.jwt()->>'member_id')::uuid))
    -- a kid resolves only while an un-revoked device binding exists, so
    -- revoking a device cuts access on the very next query
    and (
      m.role <> 'kid'
      or exists (
        select 1 from kid_devices d
        where d.member_id = m.id and d.revoked_at is null
      )
    )
    -- a friend resolves only while one of their chats is open and a device is
    -- bound, so cutting a friend off stops every policy on their next query.
    -- A guest's chats (00122) are not a friend's: they never decide access.
    and (
      not exists (select 1 from friend_links f
                   where f.member_id = m.id and not f.via_guest)
      or (
        exists (select 1 from friend_links f
                 where f.member_id = m.id and not f.via_guest and f.revoked_at is null)
        and exists (select 1 from kid_devices d
                     where d.member_id = m.id and d.revoked_at is null)
      )
    )
  limit 1;
$$;

-- ============ closing (parents) ============

-- A friend: as 00111 (every chat, the tablet and the guest-list entry). A
-- guest: every chat of theirs, and nothing else.
create or replace function public.friend_revoke(p_link_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  f record;
begin
  select id, trip_id, member_id, via_guest into f from friend_links
   where id = p_link_id and trip_id = public.member_trip_as('owner')
   for update;
  if not found then
    return false;
  end if;
  if f.via_guest then
    update friend_links set revoked_at = coalesce(revoked_at, now())
     where member_id = f.member_id and trip_id = f.trip_id and via_guest;
    return true;
  end if;
  update friend_links set revoked_at = coalesce(revoked_at, now())
   where id = f.id
      or (f.member_id is not null and member_id = f.member_id and trip_id = f.trip_id);
  if f.member_id is not null then
    update kid_devices set revoked_at = now()
     where member_id = f.member_id and revoked_at is null;
    update guests_allowlist g set revoked_at = coalesce(g.revoked_at, now())
      from members m
     where m.id = f.member_id and g.trip_id = m.trip_id and lower(g.email) = lower(m.email);
  end if;
  return true;
end;
$$;
revoke execute on function public.friend_revoke(uuid) from public, anon;
grant execute on function public.friend_revoke(uuid) to authenticated;

-- One chat only. A friend's last open chat is cutting off, as 00111; a
-- guest's last chat is just closed, the guest stays.
create or replace function public.friend_close_chat(p_link_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  f record;
begin
  select id, trip_id, member_id, via_guest into f from friend_links
   where id = p_link_id and trip_id = public.member_trip_as('owner')
   for update;
  if not found then
    return false;
  end if;
  if not f.via_guest and (f.member_id is null or not exists (
    select 1 from friend_links o
     where o.member_id = f.member_id and o.id <> f.id and o.revoked_at is null
  )) then
    return public.friend_revoke(f.id);
  end if;
  update friend_links set revoked_at = coalesce(revoked_at, now()) where id = f.id;
  return true;
end;
$$;
revoke execute on function public.friend_close_chat(uuid) from public, anon;
grant execute on function public.friend_close_chat(uuid) to authenticated;

-- ============ opening a guest's chat (parents) ============

-- Only a parent of the trip; only a guest of the same trip who has signed in
-- (has a member row), is on the guest list now, is not the "view as" test
-- guest and is not a kid's friend; only a real kid of the trip; one open chat
-- per guest and kid. Returns the chat's id (the open one if it exists), or null.
create or replace function public.guest_chat_open(p_guest_member_id uuid, p_kid_member_id uuid)
returns uuid
language plpgsql security definer set search_path = public
as $$
declare
  v_trip uuid := public.member_trip_as('owner');
  v_name text;
  v_id uuid;
begin
  if v_trip is null then
    return null;
  end if;
  select btrim(m.display_name) into v_name
    from members m
    join guests_allowlist g
      on g.trip_id = m.trip_id and lower(g.email) = lower(m.email) and g.revoked_at is null
   where m.id = p_guest_member_id and m.trip_id = v_trip
     and m.role = 'guest' and not m.is_preview
     and not exists (select 1 from friend_links f
                      where f.member_id = m.id and not f.via_guest);
  if not found then
    return null;
  end if;
  if not exists (
    select 1 from members k
     where k.id = p_kid_member_id and k.trip_id = v_trip
       and k.role = 'kid' and not k.is_preview
  ) then
    return null;
  end if;
  insert into friend_links
    (trip_id, kid_member_id, member_id, friend_name, labels, code_hash, expires_at, used_at,
     created_by, via_guest)
  values
    (v_trip, p_kid_member_id, p_guest_member_id,
     left(coalesce(nullif(v_name, ''), '?'), 60), '{}', null, now(), now(),
     public.current_member_id(), true)
  on conflict (member_id, kid_member_id) where member_id is not null and revoked_at is null
  do nothing
  returning id into v_id;
  if v_id is null then
    select id into v_id from friend_links
     where member_id = p_guest_member_id and kid_member_id = p_kid_member_id
       and revoked_at is null;
  end if;
  return v_id;
end;
$$;
revoke execute on function public.guest_chat_open(uuid, uuid) from public, anon;
grant execute on function public.guest_chat_open(uuid, uuid) to authenticated;

-- ============ the guests' activity page ============

-- 00118's body; a guest with a chat is not a friend.
create or replace function public.guest_activity(p_trip_id uuid, p_member_id uuid default null)
returns jsonb
language plpgsql
stable
security invoker
set search_path = public
as $$
declare
  v_since timestamptz := now() - interval '90 days';
  v_guests jsonb;
  v_events jsonb;
begin
  if not public.is_owner_of(p_trip_id) then
    return null;
  end if;

  with guest_members as (
    select m.id, m.display_name, m.email
      from members m
     where m.trip_id = p_trip_id and m.role = 'guest' and not m.is_preview
  ),
  roster as (
    -- every active invite, with its member row once the guest signed in
    select gm.id as member_id,
           coalesce(gm.display_name, split_part(g.email, '@', 1)) as name,
           g.labels,
           g.created_at as invited_at,
           exists (select 1 from friend_links fl where fl.member_id = gm.id and fl.revoked_at is null and not fl.via_guest) as is_friend
      from guests_allowlist g
      left join guest_members gm on lower(gm.email) = lower(g.email)
     where g.trip_id = p_trip_id and g.revoked_at is null
       and not exists (
         select 1 from members p
          where p.trip_id = p_trip_id and p.is_preview and lower(p.email) = lower(g.email)
       )
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'member_id', r.member_id,
           'name', r.name,
           'labels', to_jsonb(r.labels),
           'is_friend', r.is_friend,
           'invited_at', r.invited_at,
           'last_visit_at', v.last_at,
           'visits', coalesce(v.n, 0),
           'visits_7d', coalesce(v.n7, 0),
           'views', coalesce(cv.n, 0),
           'listens', coalesce(cv.listens, 0),
           'likes', coalesce(rx.n, 0),
           'comments', coalesce(cm.n, 0),
           'messages', coalesce(ms.n, 0),
           'last_action_at', greatest(cv.last_at, rx.last_at, cm.last_at, ms.last_at)
         ) order by v.last_at desc nulls last, r.name), '[]'::jsonb)
    into v_guests
    from roster r
    left join lateral (
      select max(gv.last_seen_at) as last_at, count(*) as n,
             count(*) filter (where gv.started_at > now() - interval '7 days') as n7
        from guest_visits gv
       where gv.member_id = r.member_id and gv.started_at > v_since
    ) v on true
    left join lateral (
      select count(*) filter (where c.episode_id is null) as n,
             count(*) filter (where c.episode_id is not null) as listens,
             max(c.last_viewed_at) as last_at
        from content_views c
       where c.member_id = r.member_id and c.first_viewed_at > v_since
    ) cv on true
    left join lateral (
      select count(*) as n, max(x.created_at) as last_at
        from reactions x where x.member_id = r.member_id and x.created_at > v_since
    ) rx on true
    left join lateral (
      select count(*) as n, max(c.created_at) as last_at
        from comments c where c.author_id = r.member_id and c.created_at > v_since
    ) cm on true
    left join lateral (
      select count(*) as n, max(m.created_at) as last_at
        from messages m
       where m.sender_id = r.member_id and m.channel = 'guests' and m.created_at > v_since
    ) ms on true;

  with who as (
    select m.id, m.display_name
      from members m
     where m.trip_id = p_trip_id and m.role = 'guest' and not m.is_preview
       and (p_member_id is null or m.id = p_member_id)
  ),
  ev as (
    select gv.member_id, 'visit'::text as kind, gv.started_at as at,
           null::text as title, null::text as text,
           extract(epoch from gv.last_seen_at - gv.started_at)::int as seconds
      from guest_visits gv join who on who.id = gv.member_id
     where gv.trip_id = p_trip_id and gv.started_at > v_since
    union all
    select c.member_id,
           case when c.post_id is not null then 'view_post'
                when c.photo_id is not null then 'view_photo'
                else 'listen' end,
           c.first_viewed_at,
           coalesce(p.title, e.title, ph.caption),
           null,
           case when c.episode_id is not null then c.heard_seconds end
      from content_views c join who on who.id = c.member_id
      left join posts p on p.id = c.post_id
      left join episodes e on e.id = c.episode_id
      left join photos ph on ph.id = c.photo_id
     where c.trip_id = p_trip_id and c.first_viewed_at > v_since
    union all
    select x.member_id, 'like', x.created_at,
           coalesce(p.title, e.title, ph.caption), null, null
      from reactions x join who on who.id = x.member_id
      left join posts p on p.id = x.post_id
      left join episodes e on e.id = x.episode_id
      left join photos ph on ph.id = x.photo_id
     where x.trip_id = p_trip_id and x.created_at > v_since
    union all
    select c.author_id, 'comment', c.created_at,
           coalesce(p.title, e.title, ph.caption), left(c.body, 140), null
      from comments c join who on who.id = c.author_id
      left join posts p on p.id = c.post_id
      left join episodes e on e.id = c.episode_id
      left join photos ph on ph.id = c.photo_id
     where c.trip_id = p_trip_id and c.created_at > v_since
    union all
    select m.sender_id, 'message', m.created_at, null, left(m.body, 140), null
      from messages m join who on who.id = m.sender_id
     where m.trip_id = p_trip_id and m.channel = 'guests' and m.created_at > v_since
  )
  select coalesce(jsonb_agg(jsonb_build_object(
           'member_id', ev.member_id,
           'name', who.display_name,
           'kind', ev.kind,
           'at', ev.at,
           'title', ev.title,
           'text', ev.text,
           'seconds', ev.seconds
         ) order by ev.at desc), '[]'::jsonb)
    into v_events
    from (select * from ev order by at desc limit 200) ev
    join who on who.id = ev.member_id;

  return jsonb_build_object('guests', v_guests, 'events', v_events);
end;
$$;

revoke execute on function public.guest_activity(uuid, uuid) from public, anon;
grant execute on function public.guest_activity(uuid, uuid) to authenticated;
