-- rollback for 00116: the guests' "where we've been" page falls back to an
-- empty list; nothing else reads this function.
drop function if exists public.trip_visited_places(uuid);
