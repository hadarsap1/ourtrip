import { describe, expect, it } from "vitest";
import { shouldDismiss } from "@/components/Sheet";

describe("shouldDismiss", () => {
  it("closes past a quarter of the sheet's height", () => {
    expect(shouldDismiss(101, 400, 0)).toBe(true);
    expect(shouldDismiss(99, 400, 0)).toBe(false);
  });
  it("closes on a downward flick, however short", () => {
    expect(shouldDismiss(20, 400, 0.8)).toBe(true);
  });
  it("never closes on an upward or zero drag", () => {
    expect(shouldDismiss(0, 400, 2)).toBe(false);
    expect(shouldDismiss(-50, 400, 2)).toBe(false);
  });
});
