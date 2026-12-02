-- Who of the guests came in, when, and what they did (Hadar 02/12/2026:
-- "a dashboard where I see which guests came in, when and what they did").
--
-- Decided with Hadar:
--   * guests only (friends' tablets are guests too, 00110, and are marked);
--     parents, kids and preview (test) guests are never counted
--   * a visit = opening the app; opens less than 30 minutes apart are one
--     visit (the row's last_seen_at moves on), so a guest who flips between
--     apps is not counted ten times
--   * "what they did" is what is already recorded: views (00085), likes,
--     comments and messages on the guests' wall. No per-screen tracking
--   * no device or browser is stored
--   * visits older than 90 days are deleted every night
--   * guests are told nothing (as #57)
--
-- RLS:
--   * guest_visits: parents of the trip read; nobody writes directly. The
--     one way in is record_guest_visit(), which writes only the caller's own
--     row, only while an active guest, never for a preview member.
--   * guest_activity(): SECURITY INVOKER - every read inside runs under the
--     caller's own policies, and it returns null to anyone but a parent of
--     the trip. Nothing here is a new way to see a row.
--   * kids, guests (other than writing their own visit), outsiders, anon:
--     nothing.
-- Probe: scripts/rls/probes/118_guest_activity.sql.

create table guest_visits (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references trips(id) on delete cascade,
  member_id uuid not null references members(id) on delete cascade,
  started_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint guest_visits_order check (last_seen_at >= started_at)
);

comment on table guest_visits is
  'Guests opening the app (00118): one row per visit, opens <30 min apart '
  'merged. Written only by record_guest_visit(), read by parents, kept 90 days.';

create index idx_guest_visits_trip_started on guest_visits(trip_id, started_at desc);
create index idx_guest_visits_member_seen on guest_visits(member_id, last_seen_at desc);

alter table guest_visits enable row level security;

create policy guest_visits_owner_select on guest_visits
  for select
  -- once-per-query form (00086): the caller's trip as a parent, not a
  -- helper call per row
  using (trip_id = (select public.member_trip_as('owner')));

-- no insert/update/delete policy and no grant: only the function below writes
revoke all on guest_visits from anon, authenticated;
grant select on guest_visits to authenticated;

-- ============ RECORDING ============

-- Called by a guest's app when it opens or comes back to the screen.
-- SECURITY DEFINER because guests have no write grant on the table; every
-- check is explicit: the caller's own member row, role guest, not a preview,
-- active on the trip's guest list. Anyone else records nothing, quietly.
create or replace function public.record_guest_visit()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_member uuid := public.current_member_id();
  v_trip uuid;
  v_visit uuid;
begin
  if v_member is null then
    return;
  end if;

  select m.trip_id into v_trip
    from members m
   where m.id = v_member and m.role = 'guest' and not m.is_preview;
  if v_trip is null or not public.is_active_guest_of(v_trip) then
    return;
  end if;

  -- two tabs opening at once must not make two visits
  perform pg_advisory_xact_lock(hashtextextended('guest_visit:' || v_member::text, 0));

  select id into v_visit
    from guest_visits
   where member_id = v_member and last_seen_at > now() - interval '30 minutes'
   order by last_seen_at desc
   limit 1;

  if v_visit is not null then
    update guest_visits set last_seen_at = now() where id = v_visit;
  else
    insert into guest_visits (trip_id, member_id) values (v_trip, v_member);
  end if;
end;
$$;

revoke execute on function public.record_guest_visit() from public, anon;
grant execute on function public.record_guest_visit() to authenticated;

-- ============ THE DASHBOARD ============

-- One call for the parents' screen. p_member_id null: every guest with
-- totals, plus the latest events of all of them. p_member_id set: that
-- guest's own events only (the list's row opened).
-- Everything is within the last 90 days, the visits' own lifetime.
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
           exists (select 1 from friend_links fl where fl.member_id = gm.id and fl.revoked_at is null) as is_friend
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

-- ============ 90 DAYS ============

create or replace function public.prune_guest_visits()
returns void
language sql
security definer
set search_path = public
as $$
  delete from guest_visits where started_at < now() - interval '90 days';
$$;

revoke execute on function public.prune_guest_visits() from public, anon, authenticated;

select cron.schedule(
  'prune-guest-visits',
  '23 2 * * *',
  $job$ select public.prune_guest_visits(); $job$
);
