-- 00115: no code to type on the tablets (decision #82). Each kid's game has
-- its own write token; the kid's home link hands it to the game. The token
-- only lets its holder add practice stats for that one kid. It replaces the
-- family code.
create table if not exists kids_progress.token (
  child text primary key references kids_progress.child (id) on delete cascade,
  token text not null default replace(gen_random_uuid()::text, '-', '')
);
alter table kids_progress.token enable row level security;
revoke all on kids_progress.token from public, anon, authenticated;
insert into kids_progress.token (child) select id from kids_progress.child
on conflict (child) do nothing;

-- the signed-in kid's own token; null for a kid who has no game
create or replace function public.kids_game_token()
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_member_role()::text is distinct from 'kid' then
    raise exception 'kids only' using errcode = '42501';
  end if;
  return (
    select t.token
    from public.members m
    join kids_progress.child c on c.name = btrim(m.display_name)
    join kids_progress.token t on t.child = c.id
    where m.id = public.current_member_id() and not m.is_preview);
end $$;
revoke all on function public.kids_game_token() from public, anon, authenticated;
grant execute on function public.kids_game_token() to authenticated;

-- same signature as before, so a game that is already open keeps working:
-- p_code now carries the child's token
create or replace function public.kids_push(p_code text, p_child text, p_payload jsonb)
returns text language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from kids_progress.token t where t.child = p_child and t.token = p_code) then
    raise exception 'bad code' using errcode = '28000';
  end if;
  if p_payload is null or octet_length(p_payload::text) > 60000
     or jsonb_typeof(p_payload->'days') is distinct from 'array' or jsonb_array_length(p_payload->'days') > 400 then
    raise exception 'bad payload' using errcode = '22023';
  end if;
  insert into kids_progress.day as t (child, day, answers, correct, seconds)
  select p_child, (e->>'d')::date,
         max(least(greatest(coalesce((e->>'a')::int,0),0),100000)),
         max(least(greatest(coalesce((e->>'c')::int,0),0),100000)),
         max(least(greatest(coalesce((e->>'s')::int,0),0),86400))
  from jsonb_array_elements(p_payload->'days') e
  where e->>'d' ~ '^\d{4}-\d{2}-\d{2}$'
  group by 2
  on conflict (child, day) do update set
    answers = greatest(t.answers, excluded.answers),
    correct = greatest(t.correct, excluded.correct),
    seconds = greatest(t.seconds, excluded.seconds);
  update kids_progress.child set snapshot = p_payload - 'days', updated_at = now() where id = p_child;
  return 'ok';
end $$;

drop table if exists kids_progress.access;
