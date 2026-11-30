// One rule for "is this the next day at the same place", shared by the
// parents' itinerary legs (lib/data/segments splitIntoStretches) and the
// guests' "where we've been" stops (lib/visited), so the two screens always
// group the trip the same way (Hadar 30/11/2026). Pure.

/** Two points within this distance are the same place (Sa Pa / סאפה). */
export const SAME_PLACE_KM = 10;

export type PlaceAt = {
  name: string | null;
  countryCode: string | null;
  lat: number | null;
  lng: number | null;
};

export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const r = Math.PI / 180;
  const dLat = (b.lat - a.lat) * r;
  const dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * Same country, and either the same name or - for two names that differ only
 * in spelling or language - points within SAME_PLACE_KM of each other.
 */
export function isSamePlace(a: PlaceAt, b: PlaceAt): boolean {
  if (a.countryCode !== b.countryCode) return false;
  if (a.name === b.name) return true;
  if (typeof a.lat !== "number" || typeof a.lng !== "number" || typeof b.lat !== "number" || typeof b.lng !== "number") {
    return false;
  }
  return distanceKm({ lat: a.lat, lng: a.lng }, { lat: b.lat, lng: b.lng }) < SAME_PLACE_KM;
}
