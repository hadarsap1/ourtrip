import { describe, expect, it, vi } from "vitest";
import { SIGN_BATCH, signMany } from "./signMany";

const ok = (paths: string[]) => Promise.resolve({ data: paths.map((p) => ({ path: p, signedUrl: `u:${p}` })), error: null });

describe("signMany", () => {
  it("signs past the 1,000-path cap in batches", async () => {
    const paths = Array.from({ length: 1008 }, (_, i) => `p${i}`);
    const sign = vi.fn(ok);
    const out = await signMany(sign, paths);
    expect(out).toHaveLength(1008);
    expect(sign).toHaveBeenCalledTimes(Math.ceil(1008 / SIGN_BATCH));
    for (const [batch] of sign.mock.calls) expect(batch.length).toBeLessThanOrEqual(SIGN_BATCH);
  });

  it("drops repeated paths and skips the call when there are none", async () => {
    const sign = vi.fn(ok);
    expect(await signMany(sign, [])).toEqual([]);
    expect(sign).not.toHaveBeenCalled();
    expect(await signMany(sign, ["a", "a"])).toHaveLength(1);
  });

  it("throws when the server refuses a batch", async () => {
    const sign = () => Promise.resolve({ data: null, error: { message: "must NOT have more than 1000 items" } });
    await expect(signMany(sign, ["a"])).rejects.toThrow("1000");
  });
});
