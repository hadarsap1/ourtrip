// "Where we've been" (decision 84): the days already lived, as stops - a run
// of consecutive days in one place is one stop. Pure, so it is tested.

export type VisitedDay = {
  day: string;
  location_name: string | null;
  country_code: string | null;
  lat: number | null;
  lng: number | null;
};

export type VisitedStop = {
  /** stable key: place + first day */
  key: string;
  /** 1-based, in trip order (the number on the map pin) */
  n: number;
  place: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
  from: string;
  to: string;
  /** days in the stop (inclusive of both ends) */
  days: number;
  /** a travel day with no known place: no number, no pin; `place` is where it led */
  transit: boolean;
};

/** A shared update's place for a date (newest of the day wins). */
export type StoryPlace = { day: string; place: string; created_at: string };

/** A name the family typed as a stand-in, not a place (Hadar 30/11/2026). */
export function isPlaceholder(name: string | null): boolean {
  return !name || /טרם נקבע|לא נקבע|\bTBD\b/i.test(name);
}

/** Two points within this distance are the same place (Sa Pa / סאפה). */
const SAME_PLACE_KM = 10;

function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * Stops in trip order; a change of place or country starts a new one.
 * A day with no point whose name is a stand-in ("וייטנאם (מקום טרם נקבע)")
 * takes the place of that day's newest shared update; with none it is a
 * travel day (`transit`), shown without a number and not counted as a place.
 * Next-door stops at nearly the same point are one stop, under the first name.
 * `stripPrefix` takes a country's name off the start of an update's place
 * ("וייטנאם Moc Chau" → "Moc Chau").
 */
export function visitedStops(
  days: VisitedDay[],
  storyPlaces: StoryPlace[] = [],
  stripPrefix: (countryCode: string) => string = () => ""
): VisitedStop[] {
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day));
  const byDay = new Map<string, StoryPlace>();
  for (const sp of storyPlaces) {
    const cur = byDay.get(sp.day);
    if (!cur || sp.created_at > cur.created_at) byDay.set(sp.day, sp);
  }

  const stops: VisitedStop[] = [];
  for (const raw of sorted) {
    let name = raw.location_name;
    let transit = false;
    if (raw.lat === null && raw.lng === null && isPlaceholder(name) && name !== null) {
      const story = byDay.get(raw.day)?.place.trim() ?? "";
      const prefix = raw.country_code ? stripPrefix(raw.country_code) : "";
      const clean = prefix && story.startsWith(prefix) ? story.slice(prefix.length).trim() : story;
      if (clean) name = clean;
      else {
        name = null;
        transit = true;
      }
    }

    const last = stops[stops.length - 1];
    const samePlace =
      last &&
      last.transit === transit &&
      last.countryCode === raw.country_code &&
      (last.place === name ||
        (!transit &&
          last.lat !== null &&
          last.lng !== null &&
          raw.lat !== null &&
          raw.lng !== null &&
          km({ lat: last.lat, lng: last.lng }, { lat: raw.lat, lng: raw.lng }) < SAME_PLACE_KM));
    if (last && samePlace) {
      last.to = raw.day;
      last.days += 1;
      last.lat ??= raw.lat;
      last.lng ??= raw.lng;
      continue;
    }
    stops.push({
      key: `${name ?? raw.country_code ?? "day"}|${raw.day}`,
      n: 0,
      place: name,
      countryCode: raw.country_code,
      lat: raw.lat,
      lng: raw.lng,
      from: raw.day,
      to: raw.day,
      days: 1,
      transit,
    });
  }
  // only real places get a number (the pin on the map); a travel day is
  // named after where it led (`place` of a transit stop = the next place)
  let n = 0;
  stops.forEach((s, i) => {
    s.n = s.transit ? 0 : ++n;
    if (s.transit) s.place = stops.slice(i + 1).find((x) => !x.transit)?.place ?? null;
  });
  return stops;
}

/** The numbers for the hero line. */
export function visitedSummary(stops: VisitedStop[]): { countries: number; places: number; days: number } {
  return {
    countries: new Set(stops.map((s) => s.countryCode).filter(Boolean)).size,
    places: new Set(stops.filter((s) => !s.transit).map((s) => s.place ?? s.countryCode)).size,
    days: stops.reduce((sum, s) => sum + s.days, 0),
  };
}

/** The photos taken during a stop (by date), newest first. */
export function photosOfStop<P extends { taken_on: string }>(stop: VisitedStop, photos: P[]): P[] {
  return photos
    .filter((p) => p.taken_on >= stop.from && p.taken_on <= stop.to)
    .sort((a, b) => b.taken_on.localeCompare(a.taken_on));
}
