import { describe, expect, it } from "vitest";
import { blockRanges, countryRoute, labelIsCountry, planCountryRoute, totalBlockDays } from "./countryRoute";
import type { ItineraryDay } from "./types";

let seq = 0;
function run(label: string, cc: string, start: string, n: number): ItineraryDay[] {
  const out: ItineraryDay[] = [];
  const d = new Date(start + "T00:00:00Z");
  for (let i = 0; i < n; i++) {
    out.push({
      id: `d${seq++}`,
      trip_id: "t",
      date: d.toISOString().slice(0, 10),
      location_name: label,
      country_code: cc,
      lat: label === "Phnom Penh" ? 11.57 : null,
      lng: label === "Phnom Penh" ? 104.93 : null,
      notes: null,
      updated_at: "",
    } as ItineraryDay);
    d.setUTCDate(d.getUTCDate() + 1);
  }
  return out;
}

const trip = [
  ...run("האנוי", "VN", "2026-12-01", 5),
  ...run("Phnom Penh", "KH", "2026-12-06", 2),
  ...run("תאילנד", "TH", "2026-12-08", 3),
  ...run("קמבודיה", "KH", "2026-12-11", 4),
  ...run("טוקיו", "JP", "2026-12-15", 2),
];

describe("countryRoute", () => {
  it("skips the past and groups by country, not town", () => {
    const r = countryRoute(trip, "2026-12-06");
    expect(r.window).toHaveLength(11);
    expect(r.blocks.map((b) => [b.countryCode, b.label, b.days])).toEqual([
      ["KH", "קמבודיה", 2],
      ["TH", "תאילנד", 3],
      ["KH", "קמבודיה", 4],
      ["JP", "טוקיו", 2],
    ]);
  });

  it("labels a block of several towns with the country name", () => {
    const days = [...run("Phnom Penh", "KH", "2027-01-01", 2), ...run("Kampot", "KH", "2027-01-03", 2)];
    const r = countryRoute(days, "2027-01-01");
    expect(r.blocks).toHaveLength(1);
    expect(r.blocks[0].label).toBe("קמבודיה");
    expect(r.blocks[0].days).toBe(4);
  });

  it("refuses a route that does not fill the window exactly", () => {
    const r = countryRoute(trip, "2026-12-06");
    const short = r.blocks.map((b, i) => (i === 0 ? { ...b, days: 1 } : b));
    expect(planCountryRoute(r, short)).toBeNull();
  });

  it("an unchanged route changes nothing", () => {
    const r = countryRoute(trip, "2026-12-06");
    expect(planCountryRoute(r, r.blocks)).toEqual([]);
  });

  it("moves Thailand after Cambodia and keeps Japan's dates", () => {
    const r = countryRoute(trip, "2026-12-06");
    const [pp, th, kh, jp] = r.blocks;
    // Cambodia takes Phnom Penh's 2 + its own 4, then Thailand 3, Japan unchanged.
    const edited = [{ ...pp, days: 6 }, th, jp];
    expect(totalBlockDays(edited)).toBe(11);
    const changes = planCountryRoute(r, edited)!;
    const byDate = Object.fromEntries(changes.map((c) => [c.day.date, [c.countryCode, c.label]]));
    // 08-10/12 were Thailand, now the Phnom Penh block
    expect(byDate["2026-12-08"]).toEqual(["KH", "קמבודיה"]);
    expect(byDate["2026-12-10"]).toEqual(["KH", "קמבודיה"]);
    // 11/12 was the other Cambodia block, so it takes the merged block's label
    expect(byDate["2026-12-11"]).toBeUndefined(); // already KH / קמבודיה
    // 12-14/12 now Thailand
    expect(byDate["2026-12-12"]).toEqual(["TH", "תאילנד"]);
    expect(byDate["2026-12-14"]).toEqual(["TH", "תאילנד"]);
    // Phnom Penh's own days and Japan untouched
    expect(byDate["2026-12-06"]).toBeUndefined();
    expect(byDate["2026-12-15"]).toBeUndefined();
    void kh;
    const ranges = blockRanges(r, edited);
    expect(ranges.get(th.key)).toEqual({ from: "2026-12-12", to: "2026-12-14" });
  });

  it("keeps town labels on days that stay in their own block", () => {
    const days = [...run("Phnom Penh", "KH", "2027-01-01", 2), ...run("Kampot", "KH", "2027-01-03", 2), ...run("תאילנד", "TH", "2027-01-05", 2)];
    const r = countryRoute(days, "2027-01-01");
    const [kh, th] = r.blocks;
    const changes = planCountryRoute(r, [{ ...kh, days: 3 }, { ...th, days: 3 }])!;
    expect(changes.map((c) => [c.day.date, c.countryCode])).toEqual([["2027-01-04", "TH"]]);
  });

  it("treats a label that only repeats the country as no label", () => {
    expect(labelIsCountry("פיליפינים", "PH")).toBe(true);
    expect(labelIsCountry("קמבודיה", "KH")).toBe(true);
    expect(labelIsCountry("וייטנאם - דרום ומרכז", "VN")).toBe(false);
  });
});
