"use client";

import { askConfirm } from "@/components/ConfirmSheet";
import { EditIcon } from "@/components/icons";
import { strings } from "@/lib/strings";

/** Shown over a field that opened with a draft: the text is the one they
 *  started, and they may drop it. */
export function DraftNotice({
  onDiscard,
  discardLabel = strings.drafts.discard,
}: {
  onDiscard: () => void;
  discardLabel?: string;
}) {
  return (
    <div role="status" className="flex items-center gap-2 rounded-xl bg-sun-tint px-3 py-1.5 text-sm text-sun-deep">
      <EditIcon className="h-4 w-4 shrink-0" />
      <span className="min-w-0 flex-1 font-bold">{strings.drafts.restored}</span>
      <button
        type="button"
        onClick={async () => {
          if (!(await askConfirm(strings.drafts.discardConfirm, strings.drafts.discardYes))) return;
          onDiscard();
        }}
        className="min-h-8 shrink-0 font-semibold underline"
      >
        {discardLabel}
      </button>
    </div>
  );
}

/** The small "טיוטה" mark next to a chat or a tile that has one waiting. */
export function DraftChip({ className = "" }: { className?: string }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full bg-sun-tint px-2 py-0.5 text-xs font-bold text-sun-deep ${className}`}
    >
      <EditIcon className="h-3 w-3" />
      {strings.drafts.chip}
    </span>
  );
}
