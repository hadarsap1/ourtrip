-- 00123: Ella's spelling chat (decision #96). The kid chats with a character
-- in her game; after each message the words she misspelled are marked and
-- she types them right. The game has no OurTrip session, only the kid's game
-- token (00115), so everything goes through the kid-chat edge function:
--   kids_chat_reserve  token check + the AI budget (00053) + a daily cap of
--                      its own, counted on the kid's member row
--   kids_chat_save     the transcript, kept 30 days
--   kids_chat_report   parents read the transcripts
-- The first two are service-role only: the tablet calls the function, never
-- these. The schema stays closed (RLS on, no grants), as in 00113.

create table if not exists kids_progress.chat_message (
  id bigint generated always as identity primary key,
  child text not null references kids_progress.child (id) on delete cascade,
  persona text not null check (persona in ('camel', 'owl', 'dolphin', 'unicorn')),
  who text not null check (who in ('kid', 'bot')),
  body text not null check (char_length(body) between 1 and 1000),
  -- on a kid message: [{wrong, right, why}], the words marked
  fixes jsonb not null default '[]'::jsonb check (jsonb_typeof(fixes) = 'array'),
  created_at timestamptz not null default now()
);
create index if not exists chat_message_child_time on kids_progress.chat_message (child, created_at);
alter table kids_progress.chat_message enable row level security;
revoke all on kids_progress.chat_message from public, anon, authenticated;

-- before the model call: the token is that kid's, the trip's monthly AI budget
-- is not spent, and the kid sent fewer than p_daily_cap messages today
create or replace function public.kids_chat_reserve(p_code text, p_child text, p_daily_cap integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_member uuid;
  v_trip uuid;
  v_today date := (now() at time zone 'utc')::date;
  v_month date := date_trunc('month', now() at time zone 'utc')::date;
  v_budget numeric;
  v_spent numeric;
  v_calls integer;
begin
  if p_code is null or not exists (
    select 1 from kids_progress.token t where t.child = p_child and t.token = p_code) then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;
  if p_daily_cap is null or p_daily_cap < 1 then
    raise exception 'kids_chat_reserve: bad arguments';
  end if;
  -- the kid's own member row: the spend is counted on it, inside the trip
  select m.id, m.trip_id into v_member, v_trip
  from public.members m
  join kids_progress.child c on c.name = btrim(m.display_name)
  where c.id = p_child and m.role = 'kid' and not m.is_preview
  order by m.created_at
  limit 1;
  if v_member is null then
    return jsonb_build_object('ok', false, 'reason', 'forbidden');
  end if;

  perform 1 from public.trips where id = v_trip for update;
  select coalesce((select monthly_budget_usd from public.trip_ai_settings where trip_id = v_trip), 10)
    into v_budget;
  select coalesce(sum(u.cost_usd), 0) into v_spent
    from public.ai_usage u join public.members m on m.id = u.member_id
   where m.trip_id = v_trip and u.day >= v_month;
  if v_spent >= v_budget then
    return jsonb_build_object('ok', false, 'reason', 'ai_budget');
  end if;

  select coalesce(sum(u.calls), 0) into v_calls
    from public.ai_usage u
   where u.member_id = v_member and u.fn = 'kid-chat' and u.day = v_today;
  if v_calls >= p_daily_cap then
    return jsonb_build_object('ok', false, 'reason', 'ai_daily_limit');
  end if;

  insert into public.ai_usage (member_id, fn, day, calls) values (v_member, 'kid-chat', v_today, 1)
  on conflict (member_id, fn, day)
  do update set calls = public.ai_usage.calls + 1, updated_at = now();

  return jsonb_build_object('ok', true, 'member_id', v_member);
end $$;
revoke all on function public.kids_chat_reserve(text, text, integer) from public, anon, authenticated;
grant execute on function public.kids_chat_reserve(text, text, integer) to service_role;

-- after the call: one kid message and the character's answer; drops what is
-- older than 30 days
create or replace function public.kids_chat_save(
  p_child text, p_persona text, p_kid text, p_fixes jsonb, p_bot text
) returns void language plpgsql security definer set search_path = '' as $$
begin
  insert into kids_progress.chat_message (child, persona, who, body, fixes)
  values (p_child, p_persona, 'kid', p_kid, coalesce(p_fixes, '[]'::jsonb)),
         (p_child, p_persona, 'bot', p_bot, '[]'::jsonb);
  delete from kids_progress.chat_message
   where child = p_child and created_at < now() - interval '30 days';
end $$;
revoke all on function public.kids_chat_save(text, text, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.kids_chat_save(text, text, text, jsonb, text) to service_role;

-- parents only, checked here and not in the screen (rule 2: kids and guests
-- never read it)
create or replace function public.kids_chat_report()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_member_role()::text is distinct from 'owner' then
    raise exception 'owners only' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'child', x.child, 'persona', x.persona, 'who', x.who, 'body', x.body,
      'fixes', x.fixes, 'at', x.created_at) order by x.created_at), '[]'::jsonb)
    from (
      select * from kids_progress.chat_message
      where created_at > now() - interval '30 days'
      order by created_at desc
      limit 600
    ) x);
end $$;
revoke all on function public.kids_chat_report() from public, anon, authenticated;
grant execute on function public.kids_chat_report() to authenticated;
