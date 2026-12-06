import { describe, expect, it } from "vitest";
import { nextStack, parentOf, showsBack } from "./backNav";

describe("showsBack", () => {
  it("hides on home and the sign-in screens only", () => {
    expect(showsBack("/")).toBe(false);
    expect(showsBack("/login")).toBe(false);
    expect(showsBack("/join/abc")).toBe(false);
    expect(showsBack("/budget")).toBe(true);
    expect(showsBack("/friends")).toBe(true);
    expect(showsBack("/guests/activity")).toBe(true);
  });
});

describe("parentOf", () => {
  it("sends a parent's More screens to More", () => {
    expect(parentOf("/friends", "owner")).toBe("/more");
    expect(parentOf("/settings", "owner")).toBe("/more");
  });
  it("sends tabs, kids and guests home", () => {
    expect(parentOf("/budget", "owner")).toBe("/");
    expect(parentOf("/more", "owner")).toBe("/");
    expect(parentOf("/friends", "kid")).toBe("/");
    expect(parentOf("/settings", "guest")).toBe("/");
  });
  it("sends a sub-screen to its screen", () => {
    expect(parentOf("/guests/activity", "owner")).toBe("/guests");
  });
});

describe("nextStack", () => {
  it("pushes, pops on a step back, ignores a repeat", () => {
    let s: string[] = [];
    s = nextStack(s, "/");
    s = nextStack(s, "/more");
    s = nextStack(s, "/friends");
    expect(s).toEqual(["/", "/more", "/friends"]);
    expect(nextStack(s, "/friends")).toEqual(s);
    expect(nextStack(s, "/more")).toEqual(["/", "/more"]);
    expect(nextStack(s, "/budget")).toEqual(["/", "/more", "/friends", "/budget"]);
  });
});
