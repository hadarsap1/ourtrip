"use client";

import Link from "next/link";
import { useState, type ComponentType } from "react";
import {
  BellIcon,
  CameraIcon,
  ChevronForwardIcon,
  JournalIcon,
  MailIcon,
  MessagesIcon,
  MicIcon,
  type IconProps,
} from "@/components/icons";
import { attentionRows } from "@/lib/approvals";
import { newFeedbackTargets } from "@/lib/feedback";
import { clearAllNotifications } from "@/lib/push";
import { strings } from "@/lib/strings";
import { useFeedbackSeen } from "@/lib/useFeedbackSeen";
import { currentFeedbackStamps, useNewFeedback } from "@/lib/useNewFeedback";
import { usePendingApprovals } from "@/lib/usePendingApprovals";
import { markAllWallRead, useUnreadWall } from "@/lib/useUnreadWall";

/**
 * "מחכה לך" on the parents' home: approvals, unread chat and new likes and
 * comments, one row each, each a link straight to it (UX pass 06/11/2026 -
 * it used to be the approvals only, and the rest was a dot on "עוד").
 * Renders nothing when nothing waits, so a quiet day costs no space.
 *
 * Owners only by construction: TodayScreen renders it in the parents' branch,
 * and every count it reads is already scoped by RLS.
 */
export function PendingApprovalsCard({ tripId }: { tripId: string }) {
  const pending = usePendingApprovals(tripId);
  const unread = useUnreadWall();
  const fresh = useNewFeedback(tripId);
  const { memberId, since, markSeen } = useFeedbackSeen();
  const [busy, setBusy] = useState(false);
  if (!pending) return null;
  const rows = attentionRows(pending, unread, fresh);
  if (rows.length === 0) return null;
  const hasNews = rows.some((row) => row.tone === "news");

  // "סמן הכל כנקרא" (Hadar 03/12/2026): every new like and comment seen, the
  // chat read and the phone's notifications gone, without opening each one.
  // Approvals are not news - they stay until a parent decides.
  const markAllRead = async () => {
    if (!memberId || busy) return;
    setBusy(true);
    const { ids, upTo } = newFeedbackTargets(currentFeedbackStamps(), since);
    if (ids.length > 0) markSeen(ids, upTo ?? undefined);
    await Promise.allSettled([
      unread > 0 ? markAllWallRead(tripId, memberId) : Promise.resolve(),
      clearAllNotifications(),
    ]);
    setBusy(false);
  };

  // Apple polish (30/11/2026, Hadar approved the mockup): an iOS inset
  // grouped list, one row per thing, each with its colored icon and count.
  // Replaces the pills of 15/11; still nothing at all on a quiet day.
  return (
    <section aria-label={strings.attention.title}>
      <div className="flex items-end justify-between gap-3">
        <h2 className="ot-section">{strings.attention.title}</h2>
        {hasNews && (
          <button
            type="button"
            onClick={() => void markAllRead()}
            disabled={busy}
            className="ot-press mb-[5px] shrink-0 pe-4 text-sm font-semibold text-sea disabled:opacity-50"
          >
            {strings.attention.markAllRead}
          </button>
        )}
      </div>
      <ul className="ot-group">
        {rows.map((row) => {
          const { Icon, tone } = rowLook(row.href);
          return (
            <li key={row.key}>
              <Link href={row.href} className="ot-row">
                <span className={`ot-tile ${tone}`}>
                  <Icon strokeWidth={2.1} />
                </span>
                <span className="min-w-0 flex-1 truncate text-[1.0625rem] text-ink">{row.label}</span>
                {row.count !== null && (
                  <span className={row.tone === "waiting" ? "ot-badge" : "ot-badge bg-surface-2! text-muted!"}>
                    <bdi>{row.count}</bdi>
                  </span>
                )}
                <ChevronForwardIcon className="h-4 w-4 shrink-0 text-ink-faint" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function rowLook(href: string): { Icon: ComponentType<IconProps>; tone: string } {
  if (href.startsWith("/photos")) return { Icon: CameraIcon, tone: "bg-cat-shop" };
  if (href.startsWith("/messages")) return { Icon: MessagesIcon, tone: "bg-cat-flight" };
  if (href.startsWith("/stories")) return { Icon: JournalIcon, tone: "bg-cat-food" };
  if (href.startsWith("/podcast")) return { Icon: MicIcon, tone: "bg-cat-lodging" };
  if (href.startsWith("/guests")) return { Icon: MailIcon, tone: "bg-cat-ins" };
  return { Icon: BellIcon, tone: "bg-cat-other" };
}
