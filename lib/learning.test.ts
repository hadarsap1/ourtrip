import { describe, expect, it } from "vitest";
import { activeMarks, chatDays, dayRows, gameFor, gameLink, podcastFor, READING_MARKS, toggleMark, toMinutes, weekSummary } from "./learning";

describe("learning", () => {
  it("gives each kid their own game and nobody else one", () => {
    expect(gameFor("אלה")?.url).toBe("/games/ella/index.html");
    expect(gameFor(" עומר ")?.url).toBe("/games/omer/index.html");
    expect(gameFor("🧪 ילד בדיקה")).toBeNull();
    expect(gameFor("toString")).toBeNull();
  });

  it("gives only Ella the science podcast", () => {
    expect(podcastFor(" אלה ")?.url).toMatch(/^https:\/\/notebooklm\.link\.google\//);
    expect(podcastFor("עומר")).toBeNull();
    expect(podcastFor("toString")).toBeNull();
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

describe("chatDays", () => {
  const line = (at: string, who: "kid" | "bot", fixes: { wrong: string; right: string }[] = [], child = "ella") =>
    ({ child, persona: "camel", who, body: "x", fixes, at });
  it("groups one kid's lines by day, newest day first, with counts", () => {
    const days = chatDays(
      [
        line("2026-12-06T10:00:00", "kid", [{ wrong: "הלכטי", right: "הלכתי" }]),
        line("2026-12-06T10:00:05", "bot"),
        line("2026-12-07T09:00:00", "kid", [], "omer"),
        line("2026-12-08T09:00:00", "kid", [{ wrong: "אבודה", right: "עבודה" }, { wrong: "כלב", right: "קלב" }]),
        line("2026-12-08T09:00:03", "bot"),
        line("2026-12-08T09:01:00", "kid"),
      ],
      "ella"
    );
    expect(days.map((d) => [d.day, d.messages, d.fixed])).toEqual([
      ["2026-12-08", 2, 2],
      ["2026-12-06", 1, 1],
    ]);
    expect(days[0].talks.flatMap((t) => t.lines)).toHaveLength(3);
  });

  it("puts her message before the answer saved with it, and keeps each character apart", () => {
    const at = "2026-12-08T09:00:00Z";
    const l = (id: number, persona: string, who: "kid" | "bot", body: string, when = at) =>
      ({ id, child: "ella", persona, who, body, fixes: [], at: when });
    const days = chatDays(
      [
        l(2, "camel", "bot", "answer 1"),
        l(1, "camel", "kid", "message 1"),
        l(4, "dolphin", "bot", "answer 2", "2026-12-08T09:01:00Z"),
        l(3, "dolphin", "kid", "message 2", "2026-12-08T09:01:00Z"),
        l(6, "camel", "bot", "answer 3", "2026-12-08T09:02:00Z"),
        l(5, "camel", "kid", "message 3", "2026-12-08T09:02:00Z"),
      ],
      "ella"
    );
    expect(days[0].talks.map((t) => [t.persona, t.lines.map((x) => x.body)])).toEqual([
      ["camel", ["message 1", "answer 1", "message 3", "answer 3"]],
      ["dolphin", ["message 2", "answer 2"]],
    ]);
    // without an id (an older report): her message still comes first
    const old = chatDays([{ ...l(0, "owl", "bot", "a"), id: undefined }, { ...l(0, "owl", "kid", "m"), id: undefined }], "ella");
    expect(old[0].talks[0].lines.map((x) => x.who)).toEqual(["kid", "bot"]);
  });
});
