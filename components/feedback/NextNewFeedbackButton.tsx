"use client";

import { useState } from "react";
import { ChevronBackIcon } from "@/components/icons";
import { newFeedback, nextAfter, targetKey, type CommentTarget } from "@/lib/feedback";
import { useFeedbackSeen } from "@/lib/useFeedbackSeen";
import type { Comment, Reaction } from "@/lib/types";

/**
 * "לעדכון הבא עם תגובה חדשה" over the feed (Hadar 01/12/2026): from "מחכה לך"
 * you land on one update's comments, and before this the next one meant back
 * to the home screen and in again. Scrolls to the next card whose likes or
 * comments are still new to me, in screen order, wrapping round.
 *
 * Live seen marks, not frozen: the feed marks a card seen 1.5 s after its
 * comments show (FeedbackBar), so the count goes down as you read. A card I
 * jumped to counts as done at once, so a quick second tap moves on. Renders
 * nothing when nothing new is left.
 */
export function NextNewFeedbackButton({
  targets,
  comments,
  reactions,
  label,
}: {
  /** the cards with comments on screen, in screen order */
  targets: CommentTarget[];
  comments: Comment[];
  reactions: Reaction[];
  label: string;
}) {
  const { memberId, since } = useFeedbackSeen();
  const [visited, setVisited] = useState<ReadonlySet<string>>(new Set());
  const ids = targets
    .filter((t) => {
      const fresh = newFeedback(t, comments, reactions, memberId, since(targetKey(t)));
      return fresh.commentIds.size + fresh.likes > 0;
    })
    .map(targetKey)
    .filter((id) => !visited.has(id));
  if (ids.length === 0) return null;

  const go = () => {
    // where I am: the last card (new or not) whose comments are already up
    // the screen; the next new one after it, else round to the first
    const order = targets.map(targetKey);
    const top = (id: string) => document.getElementById(`feedback-${id}`)?.getBoundingClientRect().top ?? Infinity;
    let here = -1;
    order.forEach((id, i) => {
      if (top(id) <= window.innerHeight * 0.6) here = i;
    });
    const after = ids.find((id) => order.indexOf(id) > here);
    const next = after ?? nextAfter(ids, here >= 0 ? order[here] : null);
    if (!next) return;
    document.getElementById(`feedback-${next}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
    setVisited((prev) => new Set(prev).add(next));
  };

  return (
    <button
      type="button"
      onClick={go}
      className="ot-press fixed start-1/2 bottom-[calc(6.5rem+env(safe-area-inset-bottom))] z-30 flex translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-sv-clay-fill py-2.5 ps-4 pe-3 text-sm font-bold text-white shadow-[var(--e2)] lg:bottom-6"
    >
      {label}
      <span className="rounded-full bg-white/25 px-2 text-xs">
        <bdi>{ids.length}</bdi>
      </span>
      <ChevronBackIcon className="h-4 w-4" />
    </button>
  );
}
