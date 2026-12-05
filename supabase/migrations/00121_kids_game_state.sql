-- 00121: a kid's game progress is kept on the server too, so the game goes on
-- from the same place on a parent's phone when the tablet is not around
-- (decision #89). The games merge it on the device (best stars win, counters
-- add up) and write it back with the version they started from; a write over
-- a newer version is refused, the game reads again and merges. Parents open
-- a kid's game from /learning with that kid's token.
alter table kids_progress.child add column if not exists state jsonb;
alter table kids_progress.child add column if not exists state_v int not null default 0;

-- the game, with the kid's own token (as kids_push, 00115): that one kid's progress
create or replace function public.kids_state_get(p_code text, p_child text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from kids_progress.token t where t.child = p_child and t.token = p_code) then
    raise exception 'bad code' using errcode = '28000';
  end if;
  return (select jsonb_build_object('state', c.state, 'v', c.state_v)
          from kids_progress.child c where c.id = p_child);
end $$;
revoke all on function public.kids_state_get(text, text) from public, anon, authenticated;
grant execute on function public.kids_state_get(text, text) to anon;

-- written only over the version the game read (p_v); otherwise {ok:false, v}
create or replace function public.kids_state_put(p_code text, p_child text, p_state jsonb, p_v int)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare nv int;
begin
  if not exists (select 1 from kids_progress.token t where t.child = p_child and t.token = p_code) then
    raise exception 'bad code' using errcode = '28000';
  end if;
  if p_state is null or jsonb_typeof(p_state) <> 'object' or octet_length(p_state::text) > 500000 then
    raise exception 'bad state' using errcode = '22023';
  end if;
  update kids_progress.child set state = p_state, state_v = state_v + 1
   where id = p_child and state_v = coalesce(p_v, -1)
  returning state_v into nv;
  if nv is null then
    return jsonb_build_object('ok', false, 'v', (select state_v from kids_progress.child where id = p_child));
  end if;
  return jsonb_build_object('ok', true, 'v', nv);
end $$;
revoke all on function public.kids_state_put(text, text, jsonb, int) from public, anon, authenticated;
grant execute on function public.kids_state_put(text, text, jsonb, int) to anon;

-- parents only, checked here: a kid's token, for opening that kid's game on
-- the parent's own device (/learning)
create or replace function public.kids_game_token_for(p_child text)
returns text language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_member_role()::text is distinct from 'owner' then
    raise exception 'owners only' using errcode = '42501';
  end if;
  return (select t.token from kids_progress.token t where t.child = p_child);
end $$;
revoke all on function public.kids_game_token_for(text) from public, anon, authenticated;
grant execute on function public.kids_game_token_for(text) to authenticated;
