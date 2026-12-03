// The last few destinations opened from "עוד" (HIG review 03/12/2026:
// "The More tab makes it harder for people to reach and notice content on
// tabs that are hidden"). Per device, in localStorage: a convenience, not
// state anyone else needs. Every access is guarded, since storage can be
// missing or blocked; then the row simply does not show.

const KEY = "ot-more-recent";
const MAX = 3;

export function readRecentMore(): string[] {
  try {
    const raw = localStorage.getItem(KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return Array.isArray(list) ? list.filter((x): x is string => typeof x === "string").slice(0, MAX) : [];
  } catch {
    return [];
  }
}

export function pushRecentMore(href: string): void {
  try {
    const next = [href, ...readRecentMore().filter((h) => h !== href)].slice(0, MAX);
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage unavailable: nothing to remember
  }
}
