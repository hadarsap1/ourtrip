// The parents' "who came in and what they did" screen (00118). Pure helpers:
// narrowing what guest_activity() returns, the summary tiles, and the Hebrew
// line for each event. The data calls are in lib/data/guestActivity.ts.

import { formatDate } from "@/lib/format";
import { strings } from "@/lib/strings";
import { formatClock } from "@/lib/views";

const s = strings.guestActivity;

/** The day the app started counting visits (00118). Views, likes, comments
 *  and messages from before it are there; visits are not. */
export const VISITS_COUNTED_FROM = "2026-12-02";

/** A guest who has not come in for this long is "quiet". */
export const QUIET_DAYS = 14;

export type GuestRow = {
  /** null: invited, never signed in */
  memberId: string | null;
  name: string;
  labels: string[];
  isFriend: boolean;
  invitedAt: string;
  lastVisitAt: string | null;
  visits: number;
  visits7d: number;
  views: number;
  listens: number;
  likes: number;
  comments: number;
  messages: number;
  lastActionAt: string | null;
};

export type ActivityKind = "visit" | "view_post" | "view_photo" | "listen" | "like" | "comment" | "message";

export type ActivityEvent = {
  memberId: string;
  name: string;
  kind: ActivityKind;
  at: string;
  title: string | null;
  text: string | null;
  /** visit: how long it lasted; listen: how far they heard */
  seconds: number | null;
};

export type GuestActivity = { guests: GuestRow[]; events: ActivityEvent[] };

const KINDS: readonly ActivityKind[] = ["visit", "view_post", "view_photo", "listen", "like", "comment", "message"];

const str = (v: unknown): string | null => (typeof v === "string" && v.length > 0 ? v : null);
const num = (v: unknown): number => (typeof v === "number" && Number.isFinite(v) ? v : 0);
const obj = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});

/** Narrow the function's answer; anything unexpected reads as "nothing". */
export function parseGuestActivity(raw: unknown): GuestActivity {
  const o = obj(raw);
  const guests = (Array.isArray(o.guests) ? o.guests : []).map((g): GuestRow => {
    const r = obj(g);
    return {
      memberId: str(r.member_id),
      name: str(r.name) ?? "",
      labels: Array.isArray(r.labels) ? r.labels.filter((l): l is string => typeof l === "string") : [],
      isFriend: r.is_friend === true,
      invitedAt: str(r.invited_at) ?? "",
      lastVisitAt: str(r.last_visit_at),
      visits: num(r.visits),
      visits7d: num(r.visits_7d),
      views: num(r.views),
      listens: num(r.listens),
      likes: num(r.likes),
      comments: num(r.comments),
      messages: num(r.messages),
      lastActionAt: str(r.last_action_at),
    };
  });
  const events = (Array.isArray(o.events) ? o.events : []).flatMap((e): ActivityEvent[] => {
    const r = obj(e);
    const kind = KINDS.find((k) => k === r.kind);
    const memberId = str(r.member_id);
    const at = str(r.at);
    if (!kind || !memberId || !at) return [];
    return [
      {
        memberId,
        name: str(r.name) ?? "",
        kind,
        at,
        title: str(r.title),
        text: str(r.text),
        seconds: typeof r.seconds === "number" && Number.isFinite(r.seconds) ? r.seconds : null,
      },
    ];
  });
  return { guests, events };
}

const DAY_MS = 86_400_000;

/** The later of the last visit and the last thing done: a guest who reads
 *  only through an old open tab still did something. */
export function lastSeen(g: GuestRow): string | null {
  if (!g.lastVisitAt) return g.lastActionAt;
  if (!g.lastActionAt) return g.lastVisitAt;
  return g.lastVisitAt > g.lastActionAt ? g.lastVisitAt : g.lastActionAt;
}

export function isQuiet(g: GuestRow, now: number): boolean {
  const seen = lastSeen(g);
  return !seen || now - new Date(seen).getTime() > QUIET_DAYS * DAY_MS;
}

export type Summary = { total: number; signedIn: number; inThisWeek: number; quiet: number };

export function summarize(guests: GuestRow[], now: number): Summary {
  return {
    total: guests.length,
    signedIn: guests.filter((g) => g.memberId).length,
    inThisWeek: guests.filter((g) => g.visits7d > 0).length,
    quiet: guests.filter((g) => isQuiet(g, now)).length,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");
const localISODate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hhmm = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

/** "עכשיו", "לפני 5 דק׳", "היום 14:05", "אתמול 09:30", "28/11/2026 14:05". */
export function when(iso: string, now: number): string {
  const d = new Date(iso);
  const diff = now - d.getTime();
  if (diff < 60_000) return s.justNow;
  if (diff < 60 * 60_000) return s.minutesAgo.replace("{n}", String(Math.floor(diff / 60_000)));
  const today = localISODate(new Date(now));
  const yesterday = localISODate(new Date(now - DAY_MS));
  const day = localISODate(d);
  if (day === today) return s.todayAt.replace("{t}", hhmm(d));
  if (day === yesterday) return s.yesterdayAt.replace("{t}", hhmm(d));
  return `${formatDate(day)} ${hhmm(d)}`;
}

const quote = (t: string | null, fallback: string) => (t ? `"${t}"` : fallback);

/** What happened, in one Hebrew line (without the guest's name). */
export function eventLine(e: ActivityEvent): string {
  switch (e.kind) {
    case "visit": {
      const minutes = Math.floor((e.seconds ?? 0) / 60);
      return minutes >= 1 ? s.evVisitFor.replace("{n}", String(minutes)) : s.evVisit;
    }
    case "view_post":
      return s.evViewPost.replace("{t}", quote(e.title, s.anUpdate));
    case "view_photo":
      return e.title ? s.evViewPhotoNamed.replace("{t}", quote(e.title, "")) : s.evViewPhoto;
    case "listen":
      return (e.seconds ? s.evListenFor.replace("{heard}", formatClock(e.seconds)) : s.evListen).replace(
        "{t}",
        quote(e.title, s.anEpisode)
      );
    case "like":
      return s.evLike.replace("{t}", quote(e.title, s.something));
    case "comment":
      return s.evComment.replace("{t}", quote(e.title, s.something));
    case "message":
      return s.evMessage;
  }
}
