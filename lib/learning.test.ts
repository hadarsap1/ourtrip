import { describe, expect, it } from "vitest";
import { activeMarks, dayRows, gameFor, gameLink, READING_MARKS, toggleMark, toMinutes, weekSummary } from "./learning";

describe("learning", () => {
  it("gives each kid their own game and nobody else one", () => {
    expect(gameFor("אלה")?.url).toBe("/games/ella/index.html");
    expect(gameFor(" עומר ")?.url).toBe("/games/omer/index.html");
    expect(gameFor("🧪 ילד בדיקה")).toBeNull();
    expect(gameFor("toString")).toBeNull();
  });

  it("hands the token to the game in the fragment only", () => {
    expect(gameLink("https://game.test/", "abc")).toBe("https://game.test/#sync=abc");
    expect(gameLink("https://game.test/", null)).toBe("https://game.test/");
  });

  it("fills empty days, oldest first, across a month boundary", () => {
    const rows = dayRows([{ d: "2026-11-30", a: 4, c: 3, s: 20 }], "2026-12-01", 3);
    expect(rows.map((r) => r.d)).toEqual(["2026-11-29", "2026-11-30", "2026-12-01"]);
    expect(rows[1]).toMatchObject({ percent: 75, minutes: 1 });
    expect(rows[2]).toMatchObject({ a: 0, percent: null, minutes: 0 });
  });

  it("sums the last 7 days only", () => {
    const rows = dayRows(
      [
        { d: "2026-11-01", a: 100, c: 100, s: 6000 },
        { d: "2026-11-29", a: 6, c: 3, s: 90 },
        { d: "2026-11-30", a: 4, c: 4, s: 90 },
      ],
      "2026-11-30"
    );
    expect(weekSummary(rows)).toEqual({ days: 2, minutes: 3, answers: 10, percent: 70 });
    expect(toMinutes(0)).toBe(0);
  });

  it("uses every mark until the parents set them, and only known marks after", () => {
    expect(activeMarks(null).size).toBe(READING_MARKS.length);
    expect(activeMarks(undefined).size).toBe(READING_MARKS.length);
    expect([...activeMarks(["patah", "kamatz", "nope"])]).toEqual(["kamatz", "patah"]);
    expect(activeMarks([]).size).toBe(0);
  });

  it("toggles a mark and keeps the teaching order", () => {
    expect(toggleMark(activeMarks(["patah"]), "kamatz")).toEqual(["kamatz", "patah"]);
    expect(toggleMark(activeMarks(["kamatz", "patah"]), "kamatz")).toEqual(["patah"]);
  });
});
