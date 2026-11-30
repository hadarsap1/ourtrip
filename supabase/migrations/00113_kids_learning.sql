-- 00113: the kids' math games in OurTrip (decision #81).
-- The games are separate static sites. Each sends practice stats with a family
-- code (public.kids_push); parents read them here. The first part records
-- objects first created by hand on 30/11/2026, so it is written to be a no-op
-- where they exist. The code's hash is data and is not part of the repository:
-- on a fresh database insert one row into kids_progress.access.
create schema if not exists kids_progress;
comment on schema kids_progress is 'Practice stats from the kids'' math games (00113)';
revoke all on schema kids_progress from public, anon, authenticated;

create table if not exists kids_progress.access (
  id boolean primary key default true check (id),
  write_hash text not null,
  view_hash text
);
alter table kids_progress.access alter column view_hash drop not null;
create table if not exists kids_progress.child (
  id text primary key check (id in ('ella', 'omer')),
  name text not null,
  snapshot jsonb,
  updated_at timestamptz
);
create table if not exists kids_progress.day (
  child text not null references kids_progress.child (id) on delete cascade,
  day date not null,
  answers int not null default 0,
  correct int not null default 0,
  seconds int not null default 0,
  primary key (child, day)
);
alter table kids_progress.access enable row level security;
alter table kids_progress.child enable row level security;
alter table kids_progress.day enable row level security;
revoke all on all tables in schema kids_progress from public, anon, authenticated;
insert into kids_progress.child (id, name) values ('ella', 'אלה'), ('omer', 'עומר')
on conflict (id) do nothing;

-- called by the games, which have no OurTrip session: the family code is the gate
create or replace function public.kids_push(p_code text, p_child text, p_payload jsonb)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from kids_progress.access
      where write_hash = encode(sha256(convert_to(coalesce(p_code, ''), 'utf8')), 'hex')) then
    raise exception 'bad code' using errcode = '42501';
  end if;
  if not exists (select 1 from kids_progress.child where id = p_child) then
    raise exception 'bad child' using errcode = '22023';
  end if;
  if jsonb_typeof(p_payload -> 'days') is distinct from 'array'
     or jsonb_array_length(p_payload -> 'days') > 400
     or octet_length(p_payload::text) > 60000 then
    raise exception 'bad payload' using errcode = '22023';
  end if;
  insert into kids_progress.day as t (child, day, answers, correct, seconds)
  select p_child, (e ->> 'd')::date,
         max(least(greatest((e ->> 'a')::int, 0), 100000)),
         max(least(greatest((e ->> 'c')::int, 0), 100000)),
         max(least(greatest((e ->> 's')::int, 0), 86400))
  from jsonb_array_elements(p_payload -> 'days') e
  group by (e ->> 'd')::date
  on conflict (child, day) do update set
    answers = greatest(t.answers, excluded.answers),
    correct = greatest(t.correct, excluded.correct),
    seconds = greatest(t.seconds, excluded.seconds);
  update kids_progress.child set snapshot = p_payload - 'days', updated_at = now() where id = p_child;
  return 'ok';
end $$;
revoke all on function public.kids_push(text, text, jsonb) from public, anon, authenticated;
grant execute on function public.kids_push(text, text, jsonb) to anon;

-- parents only, checked here and not in the screen
create or replace function public.kids_learning_report()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_member_role()::text is distinct from 'owner' then
    raise exception 'owners only' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'snapshot', c.snapshot, 'updated', c.updated_at,
      'days', (select coalesce(jsonb_agg(jsonb_build_object(
                 'd', d.day, 'a', d.answers, 'c', d.correct, 's', d.seconds) order by d.day), '[]'::jsonb)
               from kids_progress.day d where d.child = c.id and d.day > current_date - 40)
    ) order by c.id), '[]'::jsonb)
    from kids_progress.child c);
end $$;
revoke all on function public.kids_learning_report() from public, anon, authenticated;
grant execute on function public.kids_learning_report() to authenticated;
