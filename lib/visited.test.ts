import { describe, expect, it } from "vitest";
import { photosOfStop, visitedStops, visitedSummary, type VisitedDay } from "./visited";

const d = (day: string, place: string | null, cc: string | null, lat: number | null = null): VisitedDay => ({
  day,
  location_name: place,
  country_code: cc,
  lat,
  lng: lat,
});

describe("visitedStops", () => {
  it("joins consecutive days in one place and numbers stops in trip order", () => {
    const stops = visitedStops([d("2026-11-03", "Hue", "VN"), d("2026-11-01", "Hoi An", "VN"), d("2026-11-02", "Hoi An", "VN")]);
    expect(stops.map((s) => [s.n, s.place, s.from, s.to, s.days])).toEqual([
      [1, "Hoi An", "2026-11-01", "2026-11-02", 2],
      [2, "Hue", "2026-11-03", "2026-11-03", 1],
    ]);
  });

  it("coming back to a place later is a new stop", () => {
    const stops = visitedStops([d("2026-11-01", "Hanoi", "VN"), d("2026-11-02", "Ha Long", "VN"), d("2026-11-03", "Hanoi", "VN")]);
    expect(stops.map((s) => s.place)).toEqual(["Hanoi", "Ha Long", "Hanoi"]);
  });

  it("takes the first known point of a stop", () => {
    const stops = visitedStops([d("2026-11-01", "Hoi An", "VN"), d("2026-11-02", "Hoi An", "VN", 15.8)]);
    expect(stops[0].lat).toBe(15.8);
  });
});

describe("visitedSummary", () => {
  it("counts countries, distinct places and days", () => {
    const stops = visitedStops([
      d("2026-11-01", "Hanoi", "VN"),
      d("2026-11-02", "Hanoi", "VN"),
      d("2026-11-03", "Osaka", "JP"),
      d("2026-11-04", "Hanoi", "VN"),
    ]);
    expect(visitedSummary(stops)).toEqual({ countries: 2, places: 2, days: 4 });
  });
});

describe("photosOfStop", () => {
  it("keeps the photos taken during the stop, newest first", () => {
    const [stop] = visitedStops([d("2026-11-01", "Hoi An", "VN"), d("2026-11-02", "Hoi An", "VN")]);
    const photos = [{ taken_on: "2026-11-01" }, { taken_on: "2026-11-03" }, { taken_on: "2026-11-02" }];
    expect(photosOfStop(stop, photos).map((p) => p.taken_on)).toEqual(["2026-11-02", "2026-11-01"]);
  });
});

describe("visitedStops - stand-in names and same place (Hadar 30/11/2026)", () => {
  const p = (day: string, place: string, created_at = `${day}T10:00:00Z`) => ({ day, place, created_at });
  const strip = (cc: string) => (cc === "VN" ? "וייטנאם" : "");

  it("names a stand-in day by that day's newest shared update, without the country", () => {
    const stops = visitedStops(
      [d("2026-11-24", "Mai Chau", "VN", 20.6), d("2026-11-25", "וייטנאם (מקום טרם נקבע)", "VN")],
      [p("2026-11-25", "וייטנאם Mai Chau", "2026-11-25T08:00:00Z"), p("2026-11-25", "וייטנאם Moc Chau", "2026-11-25T18:00:00Z")],
      strip
    );
    expect(stops.map((s) => [s.n, s.place, s.transit])).toEqual([
      [1, "Mai Chau", false],
      [2, "Moc Chau", false],
    ]);
  });

  it("a stand-in day with no update is a travel day toward the next place: no number, not a place", () => {
    const stops = visitedStops([
      d("2026-11-27", "Mộc Sơn", "VN", 20.8),
      d("2026-11-28", "וייטנאם (מקום טרם נקבע)", "VN"),
      d("2026-11-29", "Hồ Chí Minh", "VN", 10.8),
    ]);
    expect(stops.map((s) => [s.n, s.place, s.transit])).toEqual([
      [1, "Mộc Sơn", false],
      [0, "Hồ Chí Minh", true],
      [2, "Hồ Chí Minh", false],
    ]);
    expect(visitedSummary(stops).places).toBe(2);
  });

  it("joins next-door stops at nearly the same point under the first name", () => {
    const at = (day: string, place: string, lat: number): VisitedDay => ({ day, location_name: place, country_code: "VN", lat, lng: 103.84 });
    const stops = visitedStops([at("2026-11-17", "סאפה", 22.336), at("2026-11-18", "Sa Pa", 22.34), at("2026-11-19", "סאפה", 22.336)]);
    expect(stops.map((s) => [s.place, s.days])).toEqual([["סאפה", 3]]);
  });

  it("keeps a real name the family typed without a point", () => {
    expect(visitedStops([d("2026-11-01", "Hoi An", "VN")])[0].place).toBe("Hoi An");
  });
});
