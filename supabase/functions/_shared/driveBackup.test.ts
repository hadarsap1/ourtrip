import { describe, expect, it } from "vitest";
import {
  CHUNK_BYTES,
  audioFileName,
  audioToUpload,
  buildDriveSnapshot,
  chunkRanges,
  snapshotFileName,
  totalFromContentRange,
  selectAllRows,
} from "./driveBackup";
import { DRIVE_EXCLUDED, DRIVE_TABLES, ORDER_KEYS, TABLES, orderKeysFor } from "./backupTables";

const ep = (id: string, file_path: string, extra: Partial<{ title: string; mime_type: string }> = {}) => ({
  id,
  title: extra.title ?? "יום בטוקיו",
  file_path,
  mime_type: extra.mime_type ?? "audio/webm",
  created_at: "2026-11-20T10:00:00Z",
});

describe("drive backup tables", () => {
  it("keeps the texts and the podcast, drops the vault and live credentials", () => {
    for (const t of ["posts", "messages", "comments", "episodes", "friend_messages", "itinerary_items"]) {
      expect(DRIVE_TABLES).toContain(t);
    }
    for (const t of ["documents", "document_pin", "document_passkeys", "push_subscriptions", "kid_devices", "step_tokens"]) {
      expect(DRIVE_TABLES).not.toContain(t);
    }
  });
  it("leaves the FX cache out and orders id-less tables by their key", () => {
    expect(DRIVE_TABLES).not.toContain("fx_rates");
    expect(orderKeysFor("fx_rates")).toEqual(["day", "currency"]);
    expect(orderKeysFor("posts")).toEqual(["id"]);
    for (const t of Object.keys(ORDER_KEYS)) expect(TABLES as readonly string[]).toContain(t);
  });
  it("excludes only tables that exist in the backup list", () => {
    for (const t of DRIVE_EXCLUDED) expect(TABLES as readonly string[]).toContain(t);
  });
});

describe("snapshot", () => {
  it("counts rows per table and names the file by day", () => {
    const now = new Date("2026-12-04T02:30:00Z");
    const s = buildDriveSnapshot({ posts: [{ id: "a" }, { id: "b" }], episodes: [] }, { x: "boom" }, now);
    expect(s.counts).toEqual({ posts: 2, episodes: 0 });
    expect(s.failed_tables).toEqual({ x: "boom" });
    expect(s.exported_at).toBe("2026-12-04T02:30:00.000Z");
    expect(snapshotFileName(now)).toBe("texts-2026-12-04.json");
  });
});

describe("audio", () => {
  it("names a file by date, title and short id, with the right extension", () => {
    expect(audioFileName(ep("12345678-aaaa", "t/x.wav", { mime_type: "audio/wav", title: "a/b: c" }))).toBe(
      "2026-11-20 a b c (12345678).wav",
    );
    expect(audioFileName(ep("12345678-aaaa", "t/x.ogg", { mime_type: "weird", title: "  " }))).toBe("2026-11-20 פרק (12345678).ogg");
  });
  it("uploads only paths not yet on Drive, once each", () => {
    const list = [ep("1", "t/a.webm"), ep("2", "t/b.webm"), ep("3", "t/b.webm"), ep("4", "")];
    expect(audioToUpload(list, ["t/a.webm"]).map((e) => e.id)).toEqual(["2"]);
  });
});

describe("chunks", () => {
  it("covers the whole file in inclusive ranges", () => {
    expect(chunkRanges(10, 4)).toEqual([[0, 3], [4, 7], [8, 9]]);
    expect(chunkRanges(0)).toEqual([]);
    expect(CHUNK_BYTES % (256 * 1024)).toBe(0);
  });
  it("reads the total from Content-Range", () => {
    expect(totalFromContentRange("bytes 0-99/5000")).toBe(5000);
    expect(totalFromContentRange(null)).toBeNull();
  });
});

describe("selectAllRows", () => {
  const table = (n: number, hasId = true) => async (from: number, to: number, order: string[]) => {
    if (order.includes("id") && !hasId) return { data: null, error: { message: "column x.id does not exist", code: "42703" } };
    const all = Array.from({ length: n }, (_, i) => ({ id: String(i) }));
    return { data: all.slice(from, to + 1), error: null };
  };
  it("reads past the 1000-row cap", async () => {
    const r = await selectAllRows(["id"], table(2500));
    expect(r.error).toBeNull();
    expect(r.rows).toHaveLength(2500);
  });
  it("falls back to unordered pages for a table without id", async () => {
    const r = await selectAllRows(["id"], table(10, false));
    expect(r.rows).toHaveLength(10);
  });
  it("reports an error", async () => {
    const r = await selectAllRows(["id"], async () => ({ data: null, error: { message: "nope" } }));
    expect(r.error).toBe("nope");
  });
});
