-- 00116: trip_visited_places() gives anyone on the trip the place of each day
-- already lived (date, place, country, point) and nothing ahead; outsiders,
-- revoked guests and anon get nothing. The days table itself stays closed to
-- guests (00009).
begin;
\i scripts/rls/seed.sql

insert into itinerary_days (id, trip_id, date, location_name, country_code, lat, lng, notes) values
  ('00000000-0000-0000-0000-0000000116d1', '00000000-0000-0000-0000-0000000000a1', current_date - 3, 'Hoi An', 'VN', 15.88, 108.33, 'secret note'),
  ('00000000-0000-0000-0000-0000000116d2', '00000000-0000-0000-0000-0000000000a1', current_date - 1, 'Hue', 'VN', 16.46, 107.59, null),
  ('00000000-0000-0000-0000-0000000116d3', '00000000-0000-0000-0000-0000000000a1', current_date + 5, 'Tokyo', 'JP', 35.68, 139.69, null),
  ('00000000-0000-0000-0000-0000000116d4', '00000000-0000-0000-0000-0000000000a1', current_date - 2, null, null, null, null, null);

set local role authenticated; select rls.as_guest();
select rls.check('guest: sees the places already lived',
  (select count(*) from public.trip_visited_places('00000000-0000-0000-0000-0000000000a1') where location_name in ('Hoi An', 'Hue')) = 2);
select rls.check('guest: never sees a day ahead',
  (select count(*) from public.trip_visited_places('00000000-0000-0000-0000-0000000000a1') where location_name = 'Tokyo') = 0);
select rls.check('guest: a day with no place or country is left out',
  (select count(*) from public.trip_visited_places('00000000-0000-0000-0000-0000000000a1') where location_name is null and country_code is null) = 0);
select rls.check('guest: the days table itself stays closed (00009)',
  (select count(*) from itinerary_days where id = '00000000-0000-0000-0000-0000000116d1') = 0);
reset role;

set local role authenticated; select rls.as_kid();
select rls.check('kid: sees the places already lived',
  (select count(*) from public.trip_visited_places('00000000-0000-0000-0000-0000000000a1')) >= 2);
reset role;

set local role authenticated; select rls.as_revoked();
select rls.check('revoked guest: gets nothing',
  (select count(*) from public.trip_visited_places('00000000-0000-0000-0000-0000000000a1')) = 0);
reset role;

set local role authenticated; select rls.as_outsider();
select rls.check('outsider: gets nothing',
  (select count(*) from public.trip_visited_places('00000000-0000-0000-0000-0000000000a1')) = 0);
reset role;

set local role anon; select rls.as_anon();
do $$ begin
  perform public.trip_visited_places('00000000-0000-0000-0000-0000000000a1');
  perform rls.check('anon: cannot call it', false);
exception when insufficient_privilege then
  perform rls.check('anon: cannot call it', true);
end $$;
reset role;

rollback;
