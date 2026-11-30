-- "Where we've been" for guests (Hadar 30/11/2026, decision 84). The guests'
-- card on the updates opened the full map, and a guest reads no itinerary day
-- without a done, shared item (00009), so the map came up empty.
--
-- trip_visited_places() hands out, to anyone on the trip, the place of each
-- day the family has already lived: its date, place name, country and point.
-- Nothing else about the day (no notes, no items, no bookings) and nothing
-- ahead: a day counts once its date has come in its own country's zone
-- (country_time_zone, 00069), so today's place is in - the guest home already
-- names the country of today - and tomorrow's is not. Days with neither a
-- place nor a country are left out. itinerary_days_guest_select is untouched.

create function public.trip_visited_places(p_trip_id uuid)
returns table (day date, location_name text, country_code text, lat double precision, lng double precision)
language sql stable security definer set search_path = public as $$
  select d.date, d.location_name, d.country_code, d.lat::double precision, d.lng::double precision
    from itinerary_days d
   where d.trip_id = p_trip_id
     and (public.is_owner_of(p_trip_id) or public.is_kid_of(p_trip_id) or public.is_active_guest_of(p_trip_id))
     and (d.location_name is not null or d.country_code is not null)
     and d.date <= (now() at time zone public.country_time_zone(d.country_code))::date
   order by d.date;
$$;

revoke execute on function public.trip_visited_places(uuid) from public, anon;
grant execute on function public.trip_visited_places(uuid) to authenticated;
