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
};

/** Stops in trip order; a change of place or country starts a new one. */
export function visitedStops(days: VisitedDay[]): VisitedStop[] {
  const sorted = [...days].sort((a, b) => a.day.localeCompare(b.day));
  const stops: VisitedStop[] = [];
  for (const d of sorted) {
    const last = stops[stops.length - 1];
    if (last && last.place === d.location_name && last.countryCode === d.country_code) {
      last.to = d.day;
      last.days += 1;
      last.lat ??= d.lat;
      last.lng ??= d.lng;
      continue;
    }
    stops.push({
      key: `${d.location_name ?? d.country_code ?? "day"}|${d.day}`,
      n: stops.length + 1,
      place: d.location_name,
      countryCode: d.country_code,
      lat: d.lat,
      lng: d.lng,
      from: d.day,
      to: d.day,
      days: 1,
    });
  }
  return stops;
}

/** The numbers for the hero line. */
export function visitedSummary(stops: VisitedStop[]): { countries: number; places: number; days: number } {
  return {
    countries: new Set(stops.map((s) => s.countryCode).filter(Boolean)).size,
    places: new Set(stops.map((s) => s.place ?? s.countryCode)).size,
    days: stops.reduce((sum, s) => sum + s.days, 0),
  };
}

/** The photos taken during a stop (by date), newest first. */
export function photosOfStop<P extends { taken_on: string }>(stop: VisitedStop, photos: P[]): P[] {
  return photos
    .filter((p) => p.taken_on >= stop.from && p.taken_on <= stop.to)
    .sort((a, b) => b.taken_on.localeCompare(a.taken_on));
}
