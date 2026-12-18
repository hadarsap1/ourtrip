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

/** "מדע בדרך", the 3rd grade science podcast Hadar made in NotebookLM for
 *  Ella (18/12/2026), so she hears the school material she misses on the trip.
 *  A notebook on Google's site, opened in a new tab: it is not part of the app
 *  and does not work offline. Matched by display name, as the games are. */
export const KID_PODCASTS: Record<string, { url: string }> = {
  "אלה": { url: "https://notebooklm.link.google/UsMeSDTDnrju" },
};

export function podcastFor(displayName: string) {
  const name = displayName.trim();
  return Object.hasOwn(KID_PODCASTS, name) ? KID_PODCASTS[name] : null;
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

/** Kids whose game has the spelling chat (decision 96). */
export const CHAT_KIDS = new Set(["ella"]);
export type ChatFix = { wrong: string; right: string; why?: string };
export type ChatLine = {
  id?: number;
  child: string;
  persona: string;
  who: "kid" | "bot";
  body: string;
  fixes: ChatFix[];
  at: string;
};
/** One character's conversation on one day. */
export type ChatTalk = { persona: string; lines: ChatLine[] };
export type ChatDay = { day: string; talks: ChatTalk[]; messages: number; fixed: number };

/** Her message and the character's answer are saved together, with the same
 *  time: the id breaks the tie, and without one her message comes first. */
function chatOrder(a: ChatLine, b: ChatLine): number {
  const t = Date.parse(a.at) - Date.parse(b.at);
  if (t) return t;
  if (a.id !== undefined && b.id !== undefined && a.id !== b.id) return a.id - b.id;
  return a.who === b.who ? 0 : a.who === "kid" ? -1 : 1;
}

/** One kid's chat lines (kids_chat_report) as days, newest day first; the day
 *  is the device's local date. Each day holds one conversation per character,
 *  in the order she first wrote to them that day, so the characters do not mix. */
export function chatDays(lines: ChatLine[], child: string): ChatDay[] {
  const byDay = new Map<string, ChatLine[]>();
  for (const l of [...lines].filter((l) => l.child === child).sort(chatOrder)) {
    const day = new Date(l.at).toLocaleDateString("sv");
    const list = byDay.get(day) ?? [];
    list.push(l);
    byDay.set(day, list);
  }
  return [...byDay.entries()]
    .sort((a, b) => (a[0] < b[0] ? 1 : -1))
    .map(([day, list]) => {
      const talks = new Map<string, ChatLine[]>();
      for (const l of list) talks.set(l.persona, [...(talks.get(l.persona) ?? []), l]);
      return {
        day,
        talks: [...talks.entries()].map(([persona, lines]) => ({ persona, lines })),
        messages: list.filter((l) => l.who === "kid").length,
        fixed: list.reduce((n, l) => n + (Array.isArray(l.fixes) ? l.fixes.length : 0), 0),
      };
    });
}
