"use client";

import { useState } from "react";
import { askConfirm } from "@/components/ConfirmSheet";
import { strings } from "@/lib/strings";

/**
 * Closes a form sheet, but asks first when something typed would be lost
 * (Apple review 30/11/2026, HIG Sheets: a swipe to dismiss with unsaved
 * changes is confirmed). Every way out goes through it: the swipe, the X,
 * the backdrop, Escape and a cancel button.
 *
 * `snapshot` is the form's fields as one string; the first one seen is the
 * baseline, so a form opened on an existing record is clean until edited.
 */
export function useDiscardGuard(snapshot: string, onClose: () => void): () => void {
  const [baseline] = useState(snapshot);
  const dirty = snapshot !== baseline;
  return () => void guardedClose(dirty, onClose);
}

/** The decision itself, apart from React, for tests. */
export async function guardedClose(
  dirty: boolean,
  onClose: () => void,
  ask: (question: string, yesLabel?: string) => Promise<boolean> = askConfirm
): Promise<void> {
  if (dirty && !(await ask(strings.common.discardQuestion, strings.common.discardYes))) return;
  onClose();
}
