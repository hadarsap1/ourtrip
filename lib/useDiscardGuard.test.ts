import { describe, expect, it, vi } from "vitest";
import { guardedClose } from "@/lib/useDiscardGuard";

describe("guardedClose", () => {
  it("closes a clean form without asking", async () => {
    const ask = vi.fn();
    const close = vi.fn();
    await guardedClose(false, close, ask);
    expect(ask).not.toHaveBeenCalled();
    expect(close).toHaveBeenCalledOnce();
  });
  it("asks on a dirty form and closes on yes", async () => {
    const close = vi.fn();
    await guardedClose(true, close, async () => true);
    expect(close).toHaveBeenCalledOnce();
  });
  it("keeps a dirty form open on no", async () => {
    const close = vi.fn();
    await guardedClose(true, close, async () => false);
    expect(close).not.toHaveBeenCalled();
  });
});
