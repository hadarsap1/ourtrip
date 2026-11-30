-- A code nobody used, once it expired or was cancelled, can be removed from
-- the parents' list (Hadar 30/11/2026). It has no member, no device and no
-- messages, so deleting the row loses nothing. A code still waiting, and any
-- link a friend actually used, can never be deleted here: those stay as the
-- record of who was connected.
--
-- Rollback: docs/upgrade/migrations/00117_friend_remove_code.down.sql.
-- Probe: scripts/rls/probes/117_friend_remove_code.sql.

create or replace function public.friend_remove_code(p_link_id uuid)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  delete from friend_links
   where id = p_link_id
     and trip_id = public.member_trip_as('owner')
     and member_id is null
     and used_at is null
     and (revoked_at is not null or expires_at <= now());
  return found;
end;
$$;
revoke execute on function public.friend_remove_code(uuid) from public, anon;
grant execute on function public.friend_remove_code(uuid) to authenticated;
