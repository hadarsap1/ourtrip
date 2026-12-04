// Pure helpers for backup-drive (the daily copy to the owner's Google Drive).
// Deno/Node neutral so vitest covers them (driveBackup.test.ts).

export const DRIVE_VERSION = 1;

/** Drive folder names. The root carries appProperties ourtrip=root so it is
 *  found again even if someone renames it. */
export const ROOT_FOLDER = "OurTrip - גיבוי";
export const TEXTS_FOLDER = "טקסטים";
export const AUDIO_FOLDER = "פודקאסט";

/** Drive resumable uploads take chunks in multiples of 256 KiB. 8 MiB keeps an
 *  80 MB episode to ten requests and memory to one chunk at a time. */
export const CHUNK_BYTES = 8 * 1024 * 1024;

type Row = Record<string, unknown>;

export type DriveSnapshot = {
  app: "ourtrip";
  kind: "drive-texts";
  version: number;
  exported_at: string;
  failed_tables: Record<string, string>;
  counts: Record<string, number>;
  tables: Record<string, Row[]>;
};

export function buildDriveSnapshot(
  tables: Record<string, Row[]>,
  failed: Record<string, string>,
  now = new Date(),
): DriveSnapshot {
  const counts: Record<string, number> = {};
  for (const [name, rows] of Object.entries(tables)) counts[name] = rows.length;
  return { app: "ourtrip", kind: "drive-texts", version: DRIVE_VERSION, exported_at: now.toISOString(), failed_tables: failed, counts, tables };
}

/** One file per day; a second run the same day replaces that day's file. */
export function snapshotFileName(now = new Date()): string {
  return `texts-${now.toISOString().slice(0, 10)}.json`;
}

export type EpisodeRef = { id: string; title: string; file_path: string; mime_type?: string | null; created_at: string };

const EXT: Record<string, string> = {
  "audio/webm": "webm",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/aac": "aac",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
};

/** A name a person can find in Drive: date, title, short id (titles repeat). */
export function audioFileName(e: EpisodeRef): string {
  const fromPath = e.file_path.includes(".") ? e.file_path.slice(e.file_path.lastIndexOf(".") + 1) : "";
  const ext = EXT[(e.mime_type ?? "").toLowerCase()] ?? (fromPath || "webm");
  const title = e.title.replace(/[\\/:*?"<>|\n\r\t]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "פרק";
  return `${e.created_at.slice(0, 10)} ${title} (${e.id.slice(0, 8)}).${ext}`;
}

/**
 * Which episodes still need their audio copied. A file is identified by its
 * storage path: an edited episode gets a new path (lib/data/podcast.ts), so it
 * is copied again and the earlier take stays on Drive. Nothing is ever deleted
 * from Drive - a deleted episode stays recoverable there.
 */
export function audioToUpload(episodes: EpisodeRef[], onDrive: Iterable<string>): EpisodeRef[] {
  const have = new Set(onDrive);
  const seen = new Set<string>();
  return episodes.filter((e) => {
    if (!e.file_path || have.has(e.file_path) || seen.has(e.file_path)) return false;
    seen.add(e.file_path);
    return true;
  });
}

/** Inclusive byte ranges for a file of `total` bytes. */
export function chunkRanges(total: number, chunk = CHUNK_BYTES): Array<[number, number]> {
  const out: Array<[number, number]> = [];
  for (let start = 0; start < total; start += chunk) out.push([start, Math.min(start + chunk, total) - 1]);
  return out;
}

/** "bytes 0-1023/5000" → 5000; anything else → null. */
export function totalFromContentRange(header: string | null): number | null {
  const m = header?.match(/\/(\d+)\s*$/);
  return m ? Number(m[1]) : null;
}

export const PAGE_ROWS = 1000;

export type PageResult = { data: Row[] | null; error: { message: string; code?: string } | null };

/**
 * Every row of a table, a page at a time. PostgREST returns at most
 * `max_rows` (1000 on Supabase) for one select, and says nothing when it cuts
 * a result short - a plain select("*") on a table past 1000 rows is a backup
 * that silently loses the rest (place_options had 1218 on 04/12/2026). Pages
 * are ordered by `orderBy` (backupTables.orderKeysFor); if that column does
 * not exist the table is read unordered rather than not at all.
 */
export async function selectAllRows(
  orderBy: string[],
  page: (from: number, to: number, orderBy: string[]) => Promise<PageResult>,
): Promise<{ rows: Row[]; error: string | null }> {
  let order = orderBy;
  const rows: Row[] = [];
  for (let from = 0; ; from += PAGE_ROWS) {
    let res = await page(from, from + PAGE_ROWS - 1, order);
    if (res.error && order.length > 0 && from === 0 && (res.error.code === "42703" || /column .* does not exist/i.test(res.error.message))) {
      order = [];
      res = await page(from, from + PAGE_ROWS - 1, order);
    }
    if (res.error) return { rows, error: res.error.message };
    const got = res.data ?? [];
    rows.push(...got);
    if (got.length < PAGE_ROWS) return { rows, error: null };
  }
}
