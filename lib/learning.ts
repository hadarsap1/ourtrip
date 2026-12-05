// The kids' math games: static pages inside OurTrip (decision 90, before it
// separate sites, 00113), each in public/games/<kid>/ with its own service
// worker for offline use. Opened in the same window, so an installed app
// stays installed. A kid's home links to their own game, matched by display name.
export const KID_GAMES: Record<string, { url: string }> = {
  "אלה": { url: "/games/ella/index.html" },
  "עומר": { url: "/games/omer/index.html" },
};

export function gameFor(displayName: string) {
  const name = displayName.trim();
  return Object.hasOwn(KID_GAMES, name) ? KID_GAMES[name] : null;
}

/** The link carries the kid's write token (00115) in the fragment, which no
 *  server sees; the game keeps it and drops it from the address. */
export function gameLink(url: string, token: string | null) {
  return token ? `${url}#sync=${encodeURIComponent(token)}` : url;
}

export type LearningDay = { d: string; a: number; c: number; s: number };
export type LearningStation = { l: string; s: number; p?: number | null };
export type LearningChild = {
  id: string;
  name: string;
  updated: string | null;
  snapshot: {
    note?: string;
    weak?: { t: string; n: string }[];
    groups?: { g: string; st: LearningStation[] }[];
    /** the class workbooks (`book`: one, from before), read through readWorkbooks() before use */
    books?: unknown;
    book?: unknown;
  } | null;
  days: LearningDay[];
  /** the niqqud marks the kid knows (00120); null = not set, the game uses every mark */
  marks?: string[] | null;
};

/** The niqqud marks parents tick for a reading game (00120), in teaching
 *  order. The keys match the database check and the game (masa-omer). */
export const READING_MARKS = [
  "kamatz", "patah", "hiriq", "tsere", "segol", "holam", "holam_male",
  "shuruk", "kubutz", "shva", "hataf", "dagesh",
] as const;
export type ReadingMark = (typeof READING_MARKS)[number];

/** Kids whose game reads the marks (only Omer's game has reading). */
export const READING_MARK_KIDS = new Set(["omer"]);

/** The marks a child's game uses now: every mark until the parents set them. */
export function activeMarks(marks: string[] | null | undefined): Set<ReadingMark> {
  if (!Array.isArray(marks)) return new Set(READING_MARKS);
  return new Set(READING_MARKS.filter((m) => marks.includes(m)));
}

/** Toggle one mark; the result keeps the teaching order. */
export function toggleMark(current: Set<ReadingMark>, mark: ReadingMark): ReadingMark[] {
  return READING_MARKS.filter((m) => (m === mark ? !current.has(m) : current.has(m)));
}

export type DayRow = LearningDay & { minutes: number; percent: number | null };

/** Any practice shows as at least one minute. */
export const toMinutes = (seconds: number) => (seconds > 0 ? Math.max(1, Math.round(seconds / 60)) : 0);

/** The `count` days ending today, oldest first, with empty days filled in. */
export function dayRows(days: LearningDay[], today: string, count = 30): DayRow[] {
  const byDay = new Map(days.map((d) => [d.d, d]));
  const end = new Date(`${today}T00:00:00Z`);
  return Array.from({ length: count }, (_, i) => {
    const at = new Date(end);
    at.setUTCDate(at.getUTCDate() - (count - 1 - i));
    const d = at.toISOString().slice(0, 10);
    const hit = byDay.get(d);
    const a = hit?.a ?? 0;
    const c = hit?.c ?? 0;
    const s = hit?.s ?? 0;
    return { d, a, c, s, minutes: toMinutes(s), percent: a ? Math.round((c / a) * 100) : null };
  });
}

export function weekSummary(rows: DayRow[]) {
  const week = rows.slice(-7);
  const sum = (key: "a" | "c" | "s") => week.reduce((total, r) => total + r[key], 0);
  const answers = sum("a");
  return {
    days: week.filter((r) => r.a || r.s).length,
    minutes: toMinutes(sum("s")),
    answers,
    percent: answers ? Math.round((sum("c") / answers) * 100) : null,
  };
}
