// Text that was started and not sent, kept on this device (the kids,
// 18/12/2026: "if we start writing something and leave, keep it as a draft
// and show us there is one").
//
// One draft per member and per place they write in (a "scope": a private
// chat, the family wall, a comment, an edit...). It lives in this device's
// localStorage only: each kid writes on their own tablet, and the text is the
// author's own words on the author's own device - nothing here is a security
// boundary and nothing is sent anywhere. The story composer keeps its own,
// richer draft (lib/storyDraft.ts).

export type TextDraft = {
  text: string;
  /** a little context the screen wants back (who a reply was to, and the like) */
  meta: Record<string, unknown>;
  savedAt: string;
};

export type DraftStore = Pick<Storage, "getItem" | "setItem" | "removeItem">;

/** Fired on window when a draft appears or goes, so lists can show it. */
export const DRAFT_EVENT = "ourtrip-draft-change";
const PREFIX = "ourtrip-draft:";

function store(): DraftStore | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

export function draftKey(memberId: string, scope: string): string {
  return `${PREFIX}${memberId}:${scope}`;
}

function announce(): void {
  try {
    if (typeof window !== "undefined") window.dispatchEvent(new Event(DRAFT_EVENT));
  } catch {
    // no window events: lists catch up the next time they render
  }
}

export function loadTextDraft(memberId: string, scope: string, s: DraftStore | null = store()): TextDraft | null {
  if (!s) return null;
  try {
    const raw = s.getItem(draftKey(memberId, scope));
    if (!raw) return null;
    const d = JSON.parse(raw) as Partial<TextDraft>;
    if (typeof d.text !== "string" || d.text.trim() === "") return null;
    return {
      text: d.text,
      meta: d.meta && typeof d.meta === "object" && !Array.isArray(d.meta) ? d.meta : {},
      savedAt: typeof d.savedAt === "string" ? d.savedAt : "",
    };
  } catch {
    return null;
  }
}

export function hasTextDraft(memberId: string, scope: string, s: DraftStore | null = store()): boolean {
  return loadTextDraft(memberId, scope, s) !== null;
}

/** Saves the text, or clears the draft when nothing is left in it. */
export function saveTextDraft(
  memberId: string,
  scope: string,
  text: string,
  meta: Record<string, unknown> = {},
  s: DraftStore | null = store()
): void {
  if (!s) return;
  if (text.trim() === "") {
    clearTextDraft(memberId, scope, s);
    return;
  }
  try {
    const key = draftKey(memberId, scope);
    const had = s.getItem(key) !== null;
    s.setItem(key, JSON.stringify({ text, meta, savedAt: new Date().toISOString() }));
    if (!had) announce();
  } catch {
    // storage full or blocked: writing still works, without the safety net
  }
}

export function clearTextDraft(memberId: string, scope: string, s: DraftStore | null = store()): void {
  if (!s) return;
  try {
    const key = draftKey(memberId, scope);
    if (s.getItem(key) === null) return;
    s.removeItem(key);
    announce();
  } catch {
    // nothing to do
  }
}
