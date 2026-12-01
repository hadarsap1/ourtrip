// Photos by place (Hadar 01/11/2026): the photos screen reads like the trip,
// one section per stretch in a place, newest stretch first. A photo's place
// is the itinerary day it was taken on; a day with no place (or a photo whose
// place the reader may not know) gets a section of its own by date.

import { isSamePlace } from "@/lib/samePlace";

export type PhotoPlaceInfo = {
  place: string | null;
  country_code: string | null;
  lat: number | null;
  lng: number | null;
};

export type PlaceGroup<P> = {
  /** Stable key for the section (scroll target, React key). */
  key: string;
  place: string | null;
  country_code: string | null;
  lat: number | null;
  lng: number | null;
  /** First and last day of the stretch (YYYY-MM-DD). */
  from: string;
  to: string;
  /** Newest first: latest day on top, and within a day the latest upload
   *  (Hadar 23/11/2026). */
  photos: P[];
};

/**
 * Group photos into stretches: consecutive days in the same place are one
 * section; coming back to a place later is a new one, so the screen stays in
 * trip order. `photos` may come in any order; within a place the newest photo comes first.
 * "Same place" is lib/samePlace, the rule the itinerary and "where we've been"
 * use (Sa Pa / סאפה within 10 km are one), and one place keeps one name across
 * the trip - the first it was called - so the place chips, the map pins and
 * the headings all agree (Hadar 01/12/2026).
 */
export function groupByPlace<P extends { taken_on: string; created_at?: string | null }>(
  photos: P[],
  placeOf: (photo: P) => PhotoPlaceInfo | null | undefined
): PlaceGroup<P>[] {
  const sorted = photos
    .map((photo, i) => ({ photo, i }))
    .sort((a, b) => a.photo.taken_on.localeCompare(b.photo.taken_on) || a.i - b.i);

  const groups: PlaceGroup<P>[] = [];
  let current: PlaceGroup<P> | null = null;
  for (const { photo } of sorted) {
    const info = placeOf(photo);
    const place = info?.place?.trim() || null;
    const here = { name: place, countryCode: info?.country_code ?? null, lat: info?.lat ?? null, lng: info?.lng ?? null };
    const same =
      current !== null &&
      (place !== null
        ? current.place !== null &&
          isSamePlace({ name: current.place, countryCode: current.country_code, lat: current.lat, lng: current.lng }, here)
        : current.place === null && current.to === photo.taken_on);
    if (current && same) {
      current.photos.push(photo);
      current.to = photo.taken_on;
      current.lat ??= info?.lat ?? null;
      current.lng ??= info?.lng ?? null;
      current.country_code ??= info?.country_code ?? null;
      continue;
    }
    current = {
      key: `${place ?? "day"}|${photo.taken_on}`,
      place,
      country_code: info?.country_code ?? null,
      lat: info?.lat ?? null,
      lng: info?.lng ?? null,
      from: photo.taken_on,
      to: photo.taken_on,
      photos: [photo],
    };
    groups.push(current);
  }
  // one name per place across the trip: a later stretch at a place already
  // seen under another spelling takes the first name (key keeps its own date)
  groups.forEach((group, i) => {
    if (group.place === null) return;
    const first = groups
      .slice(0, i)
      .find(
        (g) =>
          g.place !== null &&
          isSamePlace(
            { name: g.place, countryCode: g.country_code, lat: g.lat, lng: g.lng },
            { name: group.place, countryCode: group.country_code, lat: group.lat, lng: group.lng }
          )
      );
    if (first) {
      group.place = first.place;
      group.lat ??= first.lat;
      group.lng ??= first.lng;
    }
  });

  // newest first inside a place too: the latest day on top, and within a day
  // the latest upload (Hadar 23/11/2026); without an upload time (an older
  // guest-photos) the incoming order, which is already newest upload first
  const order = new Map(photos.map((p, i) => [p, i]));
  for (const group of groups) {
    group.photos.sort(
      (a, b) =>
        b.taken_on.localeCompare(a.taken_on) ||
        (b.created_at ?? "").localeCompare(a.created_at ?? "") ||
        order.get(a)! - order.get(b)!
    );
  }
  // newest stretch first, like the updates
  return groups.reverse();
}

/** Look up a photo's place by the day it was taken on. */
export function placeByDate(
  days: { date: string; location_name: string | null; country_code: string | null; lat: number | null; lng: number | null }[]
): (photo: { taken_on: string }) => PhotoPlaceInfo | undefined {
  const map = new Map(
    days.map((d) => [d.date, { place: d.location_name, country_code: d.country_code, lat: d.lat, lng: d.lng }])
  );
  return (photo) => map.get(photo.taken_on);
}
