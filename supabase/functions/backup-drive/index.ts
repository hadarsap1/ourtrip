// Daily backup to the owner's Google Drive (Hadar 04/12/2026: "make sure the
// whole site is backed up, so if something happens I can restore everything -
// above all the texts and the podcasts"). DECISIONS #87.
//
// WHY A SECOND BACKUP. backup-weekly writes into the `backups` bucket of the
// same Supabase project it protects, once a week, and copies no files. If the
// project is lost, its backups go with it, and the podcast audio was never
// copied anywhere. This function keeps a copy outside Supabase:
//
//   OurTrip - גיבוי/
//     טקסטים/texts-YYYY-MM-DD.json   every table but the vault and live
//                                    credentials (_shared/backupTables.ts),
//                                    plus the kids' game progress; one per day
//     פודקאסט/<date> <title> (<id>).webm   every episode's audio, copied once;
//                                    an edited take is copied as a new file
//
// Nothing is ever deleted from Drive: a deleted episode or post stays
// recoverable there. Photos and videos are not copied (Hadar's choice).
// Restoring is manual: docs/RESTORE.md.
//
// THE CREDENTIAL. Unlike gmail-bookings and gphotos (DECISIONS #22), this runs
// at night with nobody present, so it holds a refresh token, as a function
// secret (GOOGLE_DRIVE_REFRESH_TOKEN, with GOOGLE_DRIVE_CLIENT_ID and
// GOOGLE_DRIVE_CLIENT_SECRET). Its scope is drive.file: it sees only files
// this app created, never the rest of the owner's Drive. Revoking it in the
// Google account stops the backup and the next run pushes an alert.
//
// SILENT FAILURE is what this app's backups have died of before (the incident
// note in backup-weekly). So: any failure pushes the owners at once
// (push-send, backup-stale kind=drive); a success writes drive/last-ok.json
// in the `backups` bucket; and check_backup_freshness (00119) pushes daily if
// that file is older than two days - which also catches a cron that stopped
// calling this at all.
//
// Invoked by pg_cron daily at 02:30 UTC with the shared cron secret
// (verify_jwt=false, like backup-weekly).

import { createClient } from "npm:@supabase/supabase-js@2";
import { cronSecretOk } from "../_shared/cronAuth.ts";
import { DRIVE_TABLES, orderKeysFor } from "../_shared/backupTables.ts";
import {
  AUDIO_FOLDER,
  CHUNK_BYTES,
  ROOT_FOLDER,
  TEXTS_FOLDER,
  audioFileName,
  audioToUpload,
  buildDriveSnapshot,
  selectAllRows,
  snapshotFileName,
  totalFromContentRange,
  type EpisodeRef,
} from "../_shared/driveBackup.ts";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const DRIVE = "https://www.googleapis.com/drive/v3";
const UPLOAD = "https://www.googleapis.com/upload/drive/v3";
const FOLDER_MIME = "application/vnd.google-apps.folder";

// The function's wall clock is 150 s on the free plan. A new audio file is
// started only while there is time to finish it; what is left goes next night.
const START_NEW_FILE_BEFORE_MS = 70_000;

const service = createClient(SUPABASE_URL, SERVICE_KEY);

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

async function cronAuthorized(req: Request): Promise<boolean> {
  return cronSecretOk(req.headers.get("x-cron-secret"), Deno.env.get("CRON_SECRET"), (p_secret) =>
    service.rpc("cron_secret_matches", { p_secret }));
}

// ---------- Google ----------

async function accessToken(): Promise<string> {
  const client_id = Deno.env.get("GOOGLE_DRIVE_CLIENT_ID");
  const client_secret = Deno.env.get("GOOGLE_DRIVE_CLIENT_SECRET");
  const refresh_token = Deno.env.get("GOOGLE_DRIVE_REFRESH_TOKEN");
  if (!client_id || !client_secret || !refresh_token) throw new Error("drive not configured (GOOGLE_DRIVE_* secrets missing)");
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id, client_secret, refresh_token, grant_type: "refresh_token" }),
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body.access_token) throw new Error(`google token: ${res.status} ${body.error ?? ""}`.trim());
  return body.access_token as string;
}

type DriveFile = { id: string; name: string; appProperties?: Record<string, string> };

async function driveJson<T>(token: string, url: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(url, { ...init, headers: { authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  if (!res.ok) throw new Error(`drive ${init.method ?? "GET"} ${new URL(url).pathname}: ${res.status} ${(await res.text()).slice(0, 200)}`);
  return (await res.json()) as T;
}

const q = (s: string) => s.replace(/\\/g, "\\\\").replace(/'/g, "\\'");

async function listFiles(token: string, query: string): Promise<DriveFile[]> {
  const out: DriveFile[] = [];
  let pageToken: string | undefined;
  do {
    const params = new URLSearchParams({ q: query, fields: "nextPageToken,files(id,name,appProperties)", pageSize: "1000", spaces: "drive" });
    if (pageToken) params.set("pageToken", pageToken);
    const page = await driveJson<{ files: DriveFile[]; nextPageToken?: string }>(token, `${DRIVE}/files?${params}`);
    out.push(...page.files);
    pageToken = page.nextPageToken;
  } while (pageToken);
  return out;
}

/** A folder this app made, found by its appProperties tag (so a rename in
 *  Drive does not make a second one), created if missing. */
async function ensureFolder(token: string, name: string, tag: string, parent?: string): Promise<string> {
  const found = await listFiles(
    token,
    `mimeType='${FOLDER_MIME}' and trashed=false and appProperties has { key='ourtrip' and value='${q(tag)}' }` +
      (parent ? ` and '${q(parent)}' in parents` : ""),
  );
  if (found[0]) return found[0].id;
  const made = await driveJson<DriveFile>(token, `${DRIVE}/files?fields=id`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, appProperties: { ourtrip: tag }, ...(parent ? { parents: [parent] } : {}) }),
  });
  return made.id;
}

/** Writes today's snapshot, replacing today's file if it already exists. */
async function putJson(token: string, folder: string, name: string, content: string): Promise<void> {
  const existing = await listFiles(token, `name='${q(name)}' and '${q(folder)}' in parents and trashed=false`);
  const boundary = `ourtrip${crypto.randomUUID()}`;
  const meta = existing[0] ? {} : { name, parents: [folder], mimeType: "application/json" };
  const body =
    `--${boundary}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(meta)}\r\n` +
    `--${boundary}\r\ncontent-type: application/json\r\n\r\n${content}\r\n--${boundary}--`;
  const url = existing[0]
    ? `${UPLOAD}/files/${existing[0].id}?uploadType=multipart&fields=id`
    : `${UPLOAD}/files?uploadType=multipart&fields=id`;
  await driveJson(token, url, {
    method: existing[0] ? "PATCH" : "POST",
    headers: { "content-type": `multipart/related; boundary=${boundary}` },
    body,
  });
}

// ---------- Supabase reads ----------

async function readTable(table: string) {
  return selectAllRows(orderKeysFor(table), async (from, to, order) => {
    let query = service.from(table).select("*");
    for (const col of order) query = query.order(col);
    return await query.range(from, to);
  });
}

function storageRange(path: string, start: number, end: number): Promise<Response> {
  const enc = path.split("/").map(encodeURIComponent).join("/");
  return fetch(`${SUPABASE_URL}/storage/v1/object/authenticated/audio/${enc}`, {
    headers: { apikey: SERVICE_KEY, authorization: `Bearer ${SERVICE_KEY}`, range: `bytes=${start}-${end}` },
  });
}

/** Copies one audio file storage → Drive in CHUNK_BYTES pieces (resumable
 *  upload), so an 80 MB episode never sits in memory whole. */
async function copyAudio(token: string, folder: string, e: EpisodeRef): Promise<number> {
  const first = await storageRange(e.file_path, 0, CHUNK_BYTES - 1);
  if (first.status === 404 || first.status === 400) {
    await first.body?.cancel();
    throw new Error(`missing in storage: ${e.file_path}`);
  }
  if (!first.ok) throw new Error(`storage ${first.status} for ${e.file_path}`);
  const total = first.status === 206 ? totalFromContentRange(first.headers.get("content-range")) : Number(first.headers.get("content-length"));
  if (!total) throw new Error(`no size for ${e.file_path}`);
  const mime = e.mime_type || "audio/webm";

  const init = await fetch(`${UPLOAD}/files?uploadType=resumable&fields=id`, {
    method: "POST",
    headers: {
      authorization: `Bearer ${token}`,
      "content-type": "application/json; charset=UTF-8",
      "x-upload-content-type": mime,
      "x-upload-content-length": String(total),
    },
    body: JSON.stringify({
      name: audioFileName(e),
      parents: [folder],
      appProperties: { ourtrip: "audio", path: e.file_path, episode: e.id },
    }),
  });
  const session = init.headers.get("location");
  if (!init.ok || !session) {
    await first.body?.cancel();
    throw new Error(`drive resumable start: ${init.status}`);
  }

  let start = 0;
  let res: Response | null = first;
  while (start < total) {
    if (!res) res = await storageRange(e.file_path, start, Math.min(start + CHUNK_BYTES, total) - 1);
    if (!res.ok) throw new Error(`storage ${res.status} for ${e.file_path} at ${start}`);
    const bytes = new Uint8Array(await res.arrayBuffer());
    res = null;
    if (bytes.length === 0) throw new Error(`empty chunk for ${e.file_path} at ${start}`);
    const end = start + bytes.length - 1;
    const put = await fetch(session, {
      method: "PUT",
      headers: { "content-range": `bytes ${start}-${end}/${total}` },
      body: bytes,
    });
    if (put.status === 308) {
      await put.body?.cancel();
    } else if (put.ok) {
      await put.body?.cancel();
      if (end + 1 < total) throw new Error(`drive closed the upload early for ${e.file_path}`);
    } else {
      throw new Error(`drive chunk ${put.status} for ${e.file_path}`);
    }
    start = end + 1;
  }
  return total;
}

// ---------- alerts ----------

async function alertOwners(req: Request, reason: string): Promise<void> {
  try {
    await fetch(`${SUPABASE_URL}/functions/v1/push-send`, {
      method: "POST",
      headers: { "content-type": "application/json", "x-cron-secret": req.headers.get("x-cron-secret") ?? "" },
      body: JSON.stringify({ type: "backup-stale", kind: "drive", reason: reason.slice(0, 200) }),
    });
  } catch (err) {
    console.error(`backup-drive: alert failed: ${(err as Error).message}`);
  }
}

async function markOk(summary: Record<string, unknown>): Promise<void> {
  const { error } = await service.storage
    .from("backups")
    .upload("drive/last-ok.json", JSON.stringify({ at: new Date().toISOString(), ...summary }), {
      contentType: "application/json",
      upsert: true,
    });
  if (error) console.error(`backup-drive: last-ok: ${error.message}`);
}

// ---------- run ----------

Deno.serve(async (req) => {
  if (!(await cronAuthorized(req))) return json({ ok: false, error: "forbidden" }, 401);
  const started = Date.now();

  try {
    const token = await accessToken();
    const root = await ensureFolder(token, ROOT_FOLDER, "root");
    const textsFolder = await ensureFolder(token, TEXTS_FOLDER, "texts", root);
    const audioFolder = await ensureFolder(token, AUDIO_FOLDER, "audio", root);

    // 1. texts: every table but the vault and live credentials
    const tables: Record<string, Record<string, unknown>[]> = {};
    const failed: Record<string, string> = {};
    for (const table of DRIVE_TABLES) {
      const { rows, error } = await readTable(table);
      if (error) {
        failed[table] = error;
        console.error(`backup-drive: ${table}: ${error}`);
      } else tables[table] = rows;
    }
    // the kids' game progress lives outside the API (kids_progress, 00113)
    const kids = await service.rpc("backup_kids_progress");
    if (kids.error) failed["kids_progress"] = kids.error.message;
    else {
      const k = (kids.data ?? {}) as Record<string, Record<string, unknown>[]>;
      tables["kids_progress.child"] = k.child ?? [];
      tables["kids_progress.day"] = k.day ?? [];
    }
    if (Object.keys(tables).length === 0) throw new Error("every table failed");
    const snapshot = buildDriveSnapshot(tables, failed);
    const textsFile = snapshotFileName();
    await putJson(token, textsFolder, textsFile, JSON.stringify(snapshot));

    // 2. podcast audio: what is not on Drive yet
    const episodes = (tables["episodes"] ?? []) as unknown as EpisodeRef[];
    const onDrive = (await listFiles(token, `'${q(audioFolder)}' in parents and trashed=false`))
      .map((f) => f.appProperties?.path)
      .filter((p): p is string => !!p);
    const todo = audioToUpload(episodes, onDrive);
    const copied: string[] = [];
    const audioErrors: Record<string, string> = {};
    let bytes = 0;
    for (const e of todo) {
      if (Date.now() - started > START_NEW_FILE_BEFORE_MS) break;
      try {
        bytes += await copyAudio(token, audioFolder, e);
        copied.push(e.id);
      } catch (err) {
        audioErrors[e.id] = (err as Error).message;
        console.error(`backup-drive: audio ${e.id}: ${(err as Error).message}`);
      }
    }
    const audioLeft = todo.length - copied.length - Object.keys(audioErrors).length;

    const summary = {
      texts_file: textsFile,
      tables: Object.keys(tables).length,
      failed_tables: Object.keys(failed),
      audio_on_drive: onDrive.length + copied.length,
      audio_copied: copied.length,
      audio_bytes: bytes,
      audio_left_for_next_run: audioLeft,
      audio_errors: audioErrors,
      seconds: Math.round((Date.now() - started) / 1000),
    };

    const problems = [
      ...Object.keys(failed).map((t) => `table ${t}`),
      ...Object.keys(audioErrors).map((id) => `audio ${id.slice(0, 8)}`),
    ];
    if (problems.length > 0) {
      // the snapshot is written, but a partial backup must not look healthy
      await alertOwners(req, `partial: ${problems.join(", ")}`);
      return json({ ok: false, partial: true, ...summary }, 207);
    }
    await markOk(summary);
    return json({ ok: true, ...summary });
  } catch (err) {
    const message = (err as Error).message;
    console.error(`backup-drive: ${message}`);
    await alertOwners(req, message);
    return json({ ok: false, error: message }, 500);
  }
});
