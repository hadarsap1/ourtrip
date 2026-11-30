-- rollback for 00117: expired and cancelled codes stay on the list again.
drop function if exists public.friend_remove_code(uuid);
