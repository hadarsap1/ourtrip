"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  DRAFT_EVENT,
  clearTextDraft,
  hasTextDraft,
  loadTextDraft,
  saveTextDraft,
  type TextDraft,
} from "@/lib/textDraft";

type State = { id: string | null; text: string; restored: TextDraft | null };

function start(memberId: string | null | undefined, scope: string | null, initial: string): State {
  const id = memberId && scope ? `${memberId}|${scope}` : null;
  const draft = memberId && scope ? loadTextDraft(memberId, scope) : null;
  if (draft && draft.text !== initial) return { id, text: draft.text, restored: draft };
  return { id, text: initial, restored: null };
}

/**
 * A text field's value that is kept as a draft on this device while it is
 * typed, and comes back when the screen opens again. `initial` is what the
 * field holds with no draft (an existing text when editing, "" for a new
 * one); a draft equal to it is no draft. Sending is the screen's: it calls
 * `setText("")` (or `clear()`), which drops the draft.
 *
 * Saved on every change, not debounced: the text is short, and a tablet that
 * is closed mid-word must not lose the last letters.
 */
export function useTextDraft({
  memberId,
  scope,
  initial = "",
  meta,
}: {
  memberId: string | null | undefined;
  /** where the text is written; null while it is not known yet */
  scope: string | null;
  initial?: string;
  /** context kept with the text (who a reply was to, and the like) */
  meta?: Record<string, unknown>;
}) {
  const [state, setState] = useState<State>(() => start(memberId, scope, initial));
  const id = memberId && scope ? `${memberId}|${scope}` : null;
  // the place became known (or changed): read its draft. Set during render,
  // as React recommends for state that follows a prop.
  if (state.id !== id) {
    const next = start(memberId, scope, initial);
    // something typed before the place was known is not thrown away
    setState(!next.restored && state.id === null && state.text.trim() !== "" ? { ...next, text: state.text } : next);
  }

  const metaRef = useRef(meta);
  useEffect(() => {
    metaRef.current = meta;
  });

  const save = useCallback(
    (text: string) => {
      if (!memberId || !scope) return;
      if (text === initial || text.trim() === "") clearTextDraft(memberId, scope);
      else saveTextDraft(memberId, scope, text, metaRef.current ?? {});
    },
    [memberId, scope, initial]
  );

  const setText = useCallback(
    (text: string) => {
      setState((s) => ({ ...s, text, restored: text.trim() === "" ? null : s.restored }));
      save(text);
    },
    [save]
  );

  // the context changed while there is text: keep the draft's context current
  const metaJson = JSON.stringify(meta ?? {});
  const textRef = useRef(state.text);
  useEffect(() => {
    textRef.current = state.text;
  });
  // only a change counts: on opening, the screen has not put the restored
  // context back yet, and saving then would wipe it
  const lastMeta = useRef(metaJson);
  useEffect(() => {
    if (lastMeta.current === metaJson) return;
    lastMeta.current = metaJson;
    if (!memberId || !scope) return;
    const text = textRef.current;
    if (text.trim() !== "" && text !== initial) saveTextDraft(memberId, scope, text, JSON.parse(metaJson));
  }, [metaJson, memberId, scope, initial]);

  /** forget the draft, leave the field as it is */
  const clear = useCallback(() => {
    if (memberId && scope) clearTextDraft(memberId, scope);
    setState((s) => ({ ...s, restored: null }));
  }, [memberId, scope]);

  /** forget the draft and put the field back to `initial` */
  const discard = useCallback(() => {
    if (memberId && scope) clearTextDraft(memberId, scope);
    setState((s) => ({ ...s, text: initial, restored: null }));
  }, [memberId, scope, initial]);

  return {
    text: state.text,
    setText,
    /** the draft that was brought back when the field opened, until it is sent or dropped */
    restored: state.restored,
    clear,
    discard,
  };
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(DRAFT_EVENT, onChange);
  // another tab of the app on the same device
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(DRAFT_EVENT, onChange);
    window.removeEventListener("storage", onChange);
  };
}

/** Which of these places has a draft waiting, kept current as drafts come and go. */
export function useDraftScopes(memberId: string | null | undefined, scopes: readonly string[]): Set<string> {
  const snapshot = useSyncExternalStore(
    subscribe,
    () => (memberId ? scopes.filter((s) => hasTextDraft(memberId, s)).join("\n") : ""),
    () => ""
  );
  return useMemo(() => new Set(snapshot ? snapshot.split("\n") : []), [snapshot]);
}

/** The places drafts are kept, in one spot so lists and screens agree. */
export const draftScopes = {
  friendChat: (linkId: string) => `friend:${linkId}`,
  wall: (tripId: string) => `wall:${tripId}`,
  comment: (targetKey: string) => `comment:${targetKey}`,
  editWall: (messageId: string) => `edit-wall:${messageId}`,
  editComment: (commentId: string) => `edit-comment:${commentId}`,
  caption: (photoId: string) => `caption:${photoId}`,
};
