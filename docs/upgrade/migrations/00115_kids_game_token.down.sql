-- rollback for 00115: removes the kid's link token function. kids_push and the
-- tokens stay, because connected games keep sending with them; going back to a
-- family code means restoring the 00113 kids_push and its access table.
drop function if exists public.kids_game_token();
