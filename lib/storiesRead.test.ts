import { describe, expect, it } from "vitest";
import { parseState, startingState, unreadIds, withRead } from "./storiesRead";

const since = Date.parse("2026-12-01T08:00:00Z");
const stamps = [
  { id: "a", at: "2026-11-30T10:00:00Z" },
  { id: "b", at: "2026-12-02T10:00:00Z" },
  { id: "c", at: "2026-12-03T10:00:00Z" },
  { id: "d", at: "oops" },
];

describe("unreadIds", () => {
  it("is what went out after the starting point and was not read", () => {
    expect(unreadIds(stamps, { since, ids: [] })).toEqual(["b", "c"]);
    expect(unreadIds(stamps, { since, ids: ["c"] })).toEqual(["b"]);
  });
});

describe("withRead", () => {
  it("adds once, and keeps the same object when already read", () => {
    const s = { since, ids: ["b"] };
    expect(withRead(s, "b")).toBe(s);
    expect(withRead(s, "c").ids).toEqual(["b", "c"]);
  });
  it("drops the oldest ids past the cap", () => {
    const many = { since, ids: Array.from({ length: 600 }, (_, i) => `x${i}`) };
    const next = withRead(many, "new");
    expect(next.ids).toHaveLength(600);
    expect(next.ids[0]).toBe("x1");
    expect(next.ids.at(-1)).toBe("new");
  });
});

describe("parseState / startingState", () => {
  it("reads a stored state and refuses a broken one", () => {
    expect(parseState(JSON.stringify({ since, ids: ["a", 3] }))).toEqual({ since, ids: ["a"] });
    expect(parseState("{")).toBeNull();
    expect(parseState(JSON.stringify({ ids: [] }))).toBeNull();
    expect(parseState(null)).toBeNull();
  });
  it("starts from the home's last visit, else from now", () => {
    expect(startingState(String(since), 5)).toEqual({ since, ids: [] });
    expect(startingState(null, 5)).toEqual({ since: 5, ids: [] });
    expect(startingState("nope", 5)).toEqual({ since: 5, ids: [] });
  });
});
