-- kids_chat_report kept the transcript in created_at order, but kids_chat_save
-- writes her message and the character's answer in one transaction, so both
-- rows have the same now(): the two came back in either order, and the answer
-- could show above the message it answers. The id (identity, her row first)
-- breaks the tie. Same access as 00123: owners only.
create or replace function public.kids_chat_report()
returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if public.current_member_role()::text is distinct from 'owner' then
    raise exception 'owners only' using errcode = '42501';
  end if;
  return (
    select coalesce(jsonb_agg(jsonb_build_object(
      'id', x.id, 'child', x.child, 'persona', x.persona, 'who', x.who, 'body', x.body,
      'fixes', x.fixes, 'at', x.created_at) order by x.created_at, x.id), '[]'::jsonb)
    from (
      select * from kids_progress.chat_message
      where created_at > now() - interval '30 days'
      order by created_at desc, id desc
      limit 600
    ) x);
end $$;
revoke all on function public.kids_chat_report() from public, anon, authenticated;
grant execute on function public.kids_chat_report() to authenticated;
