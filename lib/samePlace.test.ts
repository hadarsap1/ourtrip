import { describe, expect, it } from "vitest";
import { isSamePlace } from "./samePlace";

const p = (name: string | null, lat: number | null, cc = "VN") => ({ name, countryCode: cc, lat, lng: lat === null ? null : 103.84 });

describe("isSamePlace", () => {
  it("same name, same country", () => expect(isSamePlace(p("Hanoi", null), p("Hanoi", null))).toBe(true));
  it("two spellings at nearly the same point", () => expect(isSamePlace(p("סאפה", 22.336), p("Sa Pa", 22.34))).toBe(true));
  it("different names with no point stay apart", () => expect(isSamePlace(p("סאפה", null), p("Sa Pa", 22.34))).toBe(false));
  it("far apart", () => expect(isSamePlace(p("סאפה", 22.336), p("Mai Chau", 20.66))).toBe(false));
  it("another country is never the same place", () => expect(isSamePlace(p("X", 22.336), p("X", 22.336, "LA"))).toBe(false));
});
