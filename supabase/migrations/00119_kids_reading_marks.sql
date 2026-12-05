-- 00119: the niqqud marks a kid already knows (decision #87). Parents tick
-- them in /learning; the kid's reading game pulls them with its own token and
-- shows only words and sentences made of those marks. null = not set yet, the
-- game then uses every mark (as before).
alter table kids_progress.child add column if not exists marks text[];
alter table kids_progress.child add column if not exists marks_at timestamptz;
alter table kids_progress.child drop constraint if exists child_marks_known;
alter table kids_progress.child add constraint child_marks_known check (
  marks is null or marks <@ array['kamatz','patah','tsere','segol','hiriq','holam','holam_male',
                                  'shuruk','kubutz','shva','hataf','dagesh']::text[]);

-- parents only, checked here and not in the screen
create or replace function public.kids_set_marks(p_child text, p_marks text[])
returns text[] language plpgsql security definer set search_path = '' as $$
declare v text[];
begin
  if public.current_member_role()::text is distinct from 'owner' then
    raise exception 'owners only' using errcode = '42501';
  end if;
  -- one copy of each, in a fixed order (the check constraint refuses unknown marks)
  select coalesce(array_agg(distinct m order by m), '{}') into v from unnest(coalesce(p_marks, '{}')) m;
  update kids_progress.child set marks = v, marks_at = now() where id = p_child;
  if not found then
    raise exception 'no such child' using errcode = '22023';
  end if;
  return v;
end $$;
revoke all on function public.kids_set_marks(text, text[]) from public, anon, authenticated;
grant execute on function public.kids_set_marks(text, text[]) to authenticated;

-- called by the game, which has no OurTrip session: the kid's token is the gate
-- (the same one kids_push takes, 00115), and it reads that one kid's marks only
create or replace function public.kids_marks(p_code text, p_child text)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not exists (select 1 from kids_progress.token t where t.child = p_child and t.token = p_code) then
    raise exception 'bad code' using errcode = '28000';
  end if;
  return (select jsonb_build_object('marks', to_jsonb(c.marks), 'at', c.marks_at)
          from kids_progress.child c where c.id = p_child);
end $$;
revoke all on function public.kids_marks(text, text) from public, anon, authenticated;
grant execute on function public.kids_marks(text, text) to anon;

-- the parents' report now carries the marks too
create or replace function public.kids_learning_report()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_member_role()::text is distinct from 'owner' then
    raise exception 'owners only' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', c.id, 'name', c.name, 'snapshot', c.snapshot, 'updated', c.updated_at,
      'marks', to_jsonb(c.marks),
      'days', (select coalesce(jsonb_agg(jsonb_build_object(
                 'd', d.day, 'a', d.answers, 'c', d.correct, 's', d.seconds) order by d.day), '[]'::jsonb)
               from kids_progress.day d where d.child = c.id and d.day > current_date - 40)
    ) order by c.id), '[]'::jsonb)
    from kids_progress.child c);
end $$;
revoke all on function public.kids_learning_report() from public, anon, authenticated;
grant execute on function public.kids_learning_report() to authenticated;
