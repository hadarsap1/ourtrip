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
