// Which updates ("עדכונים") a guest has read, kept on their own device
// (Hadar 06/12/2026: guests who came back after a while missed the new
// updates). An update counts as read once its card was on screen in the feed
// - not when the home opened, which is what "since you were here" counted, so
// a quick look at the home no longer swallowed them.
//
// A per-viewer convenience like lib/guestVisit.ts: it decides only what is
// marked "new"; what a guest may read at all is RLS. In a private window it
// simply starts over.

const PREFIX = "ourtrip.stories.read.";
/** The home's last visit (lib/guestVisit.ts): where an existing guest starts. */
const LAST_VISIT_KEY = "ourtrip.guestHome.lastVisit";
/** Enough for a year of updates; the oldest ids fall off first. */
const MAX_IDS = 600;

export type ReadState = {
  /** updates that went out before this (ms) count as read */
  since: number;
  /** updates read one by one after `since` */
  ids: string[];
};

export type StoryStamp = { id: string; at: string };

/** The updates in `stamps` that are not read yet, in the order given. */
export function unreadIds(stamps: StoryStamp[], state: ReadState): string[] {
  const read = new Set(state.ids);
  return stamps
    .filter((s) => {
      const at = Date.parse(s.at);
      return Number.isFinite(at) && at > state.since && !read.has(s.id);
    })
    .map((s) => s.id);
}

/** The state with this update read (the same object if it already was). */
export function withRead(state: ReadState, id: string): ReadState {
  if (state.ids.includes(id)) return state;
  return { since: state.since, ids: [...state.ids, id].slice(-MAX_IDS) };
}

/** A stored value, or null when it is missing or broken. */
export function parseState(raw: string | null): ReadState | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Partial<ReadState>;
    if (typeof v.since !== "number" || !Number.isFinite(v.since) || !Array.isArray(v.ids)) return null;
    return { since: v.since, ids: v.ids.filter((x): x is string => typeof x === "string") };
  } catch {
    return null;
  }
}

/**
 * Where a guest with nothing stored starts: from their last visit to the home
 * if they had one (what was new then is still new), else from now - a first
 * visit does not open with every update ever written marked "new".
 */
export function startingState(lastVisitRaw: string | null, now: number): ReadState {
  const at = lastVisitRaw ? Number(lastVisitRaw) : NaN;
  return { since: Number.isFinite(at) && at > 0 ? at : now, ids: [] };
}

const listeners = new Set<() => void>();
const cache = new Map<string, ReadState>();

/** This member's read state on this device (created on first read). */
export function readState(memberId: string, now: number = Date.now()): ReadState {
  const hit = cache.get(memberId);
  if (hit) return hit;
  let state: ReadState;
  try {
    const stored = parseState(window.localStorage.getItem(PREFIX + memberId));
    state = stored ?? startingState(window.localStorage.getItem(LAST_VISIT_KEY), now);
    if (!stored) window.localStorage.setItem(PREFIX + memberId, JSON.stringify(state));
  } catch {
    state = { since: now, ids: [] };
  }
  cache.set(memberId, state);
  return state;
}

/** Marks one update read and tells every listener (the tab badge, the home). */
export function markStoryRead(memberId: string, id: string): void {
  const before = readState(memberId);
  const next = withRead(before, id);
  if (next === before) return;
  cache.set(memberId, next);
  try {
    window.localStorage.setItem(PREFIX + memberId, JSON.stringify(next));
  } catch {
    // private mode: read for this visit only
  }
  for (const notify of listeners) notify();
}

export function subscribeStoriesRead(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
