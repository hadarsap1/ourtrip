import { describe, expect, it, vi } from "vitest";
import { IDS_PER_REQUEST, PAGE_ROWS, chunks, selectAll, selectAllByIds } from "./selectAll";

/** A table of `n` rows behind a server that caps a read at `cap` rows. */
function table(n: number, cap = PAGE_ROWS) {
  const rows = Array.from({ length: n }, (_, i) => ({ id: i }));
  return vi.fn((from: number, to: number) =>
    Promise.resolve({ data: rows.slice(from, Math.min(to + 1, from + cap)), error: null })
  );
}

describe("selectAll", () => {
  it("reads past the 1,000-row cap", async () => {
    const page = table(1267);
    const out = await selectAll(page);
    expect(out).toHaveLength(1267);
    expect(out.map((r) => r.id)).toEqual(Array.from({ length: 1267 }, (_, i) => i));
    expect(page).toHaveBeenCalledTimes(2);
  });

  it("asks once more when the table is an exact multiple of a page", async () => {
    const page = table(2000);
    expect(await selectAll(page)).toHaveLength(2000);
    expect(page).toHaveBeenCalledTimes(3);
  });

  it("reads a small table in one call, an empty one too", async () => {
    expect(await selectAll(table(5))).toHaveLength(5);
    const empty = table(0);
    expect(await selectAll(empty)).toEqual([]);
    expect(empty).toHaveBeenCalledTimes(1);
  });

  it("throws on a failed page instead of returning what it had", async () => {
    let calls = 0;
    const page = () =>
      Promise.resolve(
        calls++ === 0
          ? { data: Array.from({ length: PAGE_ROWS }, (_, i) => ({ id: i })), error: null }
          : { data: null, error: { message: "boom" } }
      );
    await expect(selectAll(page)).rejects.toThrow("boom");
  });
});

describe("chunks / selectAllByIds", () => {
  it("splits ids under the per-request limit and drops repeats", () => {
    const ids = Array.from({ length: 437 }, (_, i) => `id${i}`);
    const parts = chunks([...ids, "id0"]);
    expect(parts).toHaveLength(Math.ceil(437 / IDS_PER_REQUEST));
    expect(parts.flat()).toEqual(ids);
  });

  it("asks for every chunk and joins the rows", async () => {
    const ids = Array.from({ length: 250 }, (_, i) => `id${i}`);
    const page = vi.fn((batch: string[]) => Promise.resolve({ data: batch.map((id) => ({ id })), error: null }));
    const out = await selectAllByIds(ids, page);
    expect(out.map((r) => r.id).sort()).toEqual([...ids].sort());
    expect(page).toHaveBeenCalledTimes(3);
    for (const [batch] of page.mock.calls) expect(batch.length).toBeLessThanOrEqual(IDS_PER_REQUEST);
  });

  it("makes no call for no ids", async () => {
    const page = vi.fn();
    expect(await selectAllByIds([], page)).toEqual([]);
    expect(page).not.toHaveBeenCalled();
  });
});
