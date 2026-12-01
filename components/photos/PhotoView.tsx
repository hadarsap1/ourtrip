"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ChevronBackIcon, ChevronForwardIcon, CloseIcon } from "@/components/icons";
import { FeedbackBar } from "@/components/feedback/FeedbackBar";
import { ViewersChip } from "@/components/feedback/ViewersChip";
import { VideoFrame } from "@/components/photos/VideoFrame";
import { useRecordOnOpen } from "@/lib/useRecordView";
import { formatDate } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { Comment, Member, Reaction } from "@/lib/types";

/** What both the family's and the guests' photo lists can hand over. */
export type ViewedPhoto = {
  id: string;
  /** the photo, or a video's poster frame (00099) */
  url: string | null;
  /** the video itself; absent or null for a photo */
  videoUrl?: string | null;
  /** small copy for tiles (00105); absent or null when there is none */
  thumbUrl?: string | null;
  caption: string | null;
  taken_on: string;
  uploaded_by?: string;
  /** the groups it went to, when not everyone (00063) - shown to the family */
  audience?: string[];
  /** approved and shared with guests: parents see "0 ראו" too (00085) */
  sharedWithGuests?: boolean;
};

// A tapped photo as a post: the picture, its whole text, and the likes and
// comments under it (00077). Who may write what is RLS: guests and parents
// comment, kids read; a guest only ever opens a photo that passed rule 3.
export function PhotoView({
  photo,
  tripId,
  member,
  members,
  reactions,
  comments,
  onChanged,
  onToast,
  onClose,
  onChangeDate,
  storyFeedback,
  onPrev,
  onNext,
  nextNew,
  position,
  manage,
}: {
  photo: ViewedPhoto;
  tripId: string;
  member: Member;
  members: Member[];
  reactions: Reaction[];
  comments: Comment[];
  onChanged: () => void;
  onToast: (message: string) => void;
  onClose: () => void;
  /** Parents only: move the photo to another day, and so its place (00084). */
  onChangeDate?: (date: string) => Promise<void>;
  /** The photo is in an update with likes or comments: they live on the
   *  update, so the sheet links there - the tile said "2 בעדכון" and the
   *  sheet showed nothing (Hadar 06/11/2026). */
  storyFeedback?: ReactNode;
  /** Swipe / arrows between the photos of the list it was opened from. */
  onPrev?: () => void;
  onNext?: () => void;
  /** "לתמונה הבאה עם תגובה חדשה" and how many are left (Hadar 01/12/2026):
   *  from "מחכה לך" to one commented photo after another without closing */
  nextNew?: { count: number; onOpen: () => void };
  /** "3 מתוך 24" */
  position?: { index: number; total: number };
  /** The family's controls for this photo (share, groups, text, delete). */
  manage?: ReactNode;
}) {
  const [editingDate, setEditingDate] = useState(false);
  const [date, setDate] = useState(photo.taken_on);
  const [saving, setSaving] = useState(false);
  const author = photo.uploaded_by ? members.find((m) => m.id === photo.uploaded_by)?.display_name : null;
  // a guest opened it (00085); RLS records it only if the photo passed rule 3
  useRecordOnOpen(photo.id);
  const touch = useRef<{ x: number; y: number } | null>(null);

  // Escape closes, the arrows move (RTL: the left arrow is "next")
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      else if (e.key === "ArrowLeft") onNext?.();
      else if (e.key === "ArrowRight") onPrev?.();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, onNext, onPrev]);

  // A full-screen viewer (iOS Photos, decision 84): the picture on black,
  // swipe or the side arrows for the next one, and the text, likes and
  // comments in a panel under it.
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={formatDate(photo.taken_on)}
      // z 55: over the bar (50), under the sheets it opens (60)
      className="ot-fade-in fixed inset-0 z-[55] flex flex-col bg-black pt-[env(safe-area-inset-top)] text-white"
    >
      <div className="flex h-12 shrink-0 items-center justify-between gap-2 px-2">
        <button
          type="button"
          onClick={onClose}
          aria-label={strings.common.close}
          className="ot-press grid h-11 w-11 place-items-center rounded-full"
        >
          <span className="grid h-8 w-8 place-items-center rounded-full bg-white/15">
            <CloseIcon className="h-4 w-4" />
          </span>
        </button>
        <span className="min-w-0 truncate text-center text-[0.9375rem] font-semibold">
          <bdi dir="ltr">{formatDate(photo.taken_on)}</bdi>
          {position && position.total > 1 && (
            <span className="ms-2 font-normal text-white/70">
              {"· "}
              {strings.photos.position.replace("{i}", String(position.index + 1)).replace("{n}", String(position.total))}
            </span>
          )}
        </span>
        <span className="w-11" aria-hidden="true" />
      </div>

      <div
        className="relative flex min-h-0 flex-1 items-center justify-center"
        onTouchStart={(e) => {
          touch.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
        }}
        onTouchEnd={(e) => {
          const start = touch.current;
          touch.current = null;
          if (!start) return;
          const dx = e.changedTouches[0].clientX - start.x;
          const dy = e.changedTouches[0].clientY - start.y;
          if (Math.abs(dx) < 50 || Math.abs(dx) < Math.abs(dy)) return;
          // RTL: the next photo comes in from the left, so a swipe to the right
          if (dx > 0) onNext?.();
          else onPrev?.();
        }}
      >
        {photo.videoUrl ? (
          <VideoFrame
            poster={photo.url}
            src={photo.videoUrl}
            alt={photo.caption ?? ""}
            className="h-full w-full"
            mediaClassName="h-full w-full object-contain"
          />
        ) : photo.url && (
          // eslint-disable-next-line @next/next/no-img-element -- signed URL
          <img key={photo.id} src={photo.url} alt={photo.caption ?? ""} className="ot-fade-in h-full w-full object-contain" />
        )}
        {onPrev && (
          <button
            type="button"
            onClick={onPrev}
            aria-label={strings.photos.prev}
            className="ot-press absolute start-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/35 backdrop-blur-md"
          >
            <ChevronBackIcon className="h-5 w-5" />
          </button>
        )}
        {onNext && (
          <button
            type="button"
            onClick={onNext}
            aria-label={strings.photos.next}
            className="ot-press absolute end-2 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-black/35 backdrop-blur-md"
          >
            <ChevronForwardIcon className="h-5 w-5" />
          </button>
        )}
        {nextNew && nextNew.count > 0 && (
          <button
            type="button"
            onClick={nextNew.onOpen}
            className="ot-press absolute bottom-3 start-1/2 flex translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-black/55 py-2 ps-4 pe-3 text-sm font-bold backdrop-blur-md"
          >
            {strings.attention.nextPhoto}
            <span className="rounded-full bg-white/25 px-2 text-xs">
              <bdi>{nextNew.count}</bdi>
            </span>
            <ChevronBackIcon className="h-4 w-4" />
          </button>
        )}
      </div>

      <div className="max-h-[42dvh] shrink-0 overflow-y-auto overscroll-contain rounded-t-[22px] bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] text-ink">
      <div className="space-y-3">
        {author && <p className="text-xs font-semibold text-ink-soft">{strings.photos.by.replace("{name}", author)}</p>}
        <ViewersChip target={{ photoId: photo.id }} members={members} alwaysShow={photo.sharedWithGuests === true} />
        {onChangeDate && !editingDate && (
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-ink-soft">{strings.photos.takenOn.replace("{date}", formatDate(photo.taken_on))}</p>
            <button
              type="button"
              onClick={() => {
                setDate(photo.taken_on);
                setEditingDate(true);
              }}
              className="rounded-lg bg-paper-deep px-2.5 py-1 text-xs font-semibold text-ink-soft"
            >
              {strings.photos.changeDate}
            </button>
          </div>
        )}
        {onChangeDate && editingDate && (
          <form
            className="space-y-2 rounded-xl border border-line p-3"
            onSubmit={(e) => {
              e.preventDefault();
              if (saving || !date || date === photo.taken_on) {
                setEditingDate(false);
                return;
              }
              setSaving(true);
              void onChangeDate(date)
                .then(() => setEditingDate(false))
                .finally(() => setSaving(false));
            }}
          >
            <p className="text-xs text-ink-soft">{strings.photos.dateHint}</p>
            <input
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              aria-label={strings.photos.changeDate}
              className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-ink"
            />
            {/* the picker follows the phone's locale; this line is always DD/MM/YYYY */}
            {date && <p className="text-sm font-semibold text-ink">{formatDate(date)}</p>}
            <div className="flex gap-2">
              <button
                type="submit"
                disabled={saving}
                className="flex-1 rounded-xl bg-sea py-2.5 font-semibold text-on-sea disabled:opacity-60"
              >
                {strings.common.save}
              </button>
              <button
                type="button"
                onClick={() => setEditingDate(false)}
                className="flex-1 rounded-xl py-2.5 font-semibold text-ink-soft bg-track ot-press"
              >
                {strings.common.cancel}
              </button>
            </div>
          </form>
        )}
        {photo.caption && (
          <p dir="auto" className="whitespace-pre-wrap break-words text-base leading-[1.7] text-ink">
            {photo.caption}
          </p>
        )}
        {storyFeedback}
        <FeedbackBar
          tripId={tripId}
          member={member}
          members={members}
          target={{ photoId: photo.id }}
          reactions={reactions}
          comments={comments}
          onChanged={onChanged}
          onToast={onToast}
          audience={photo.audience ?? []}
        />
        {manage && (
          <section aria-label={strings.photos.manage} className="space-y-2 border-t border-hairline pt-3">
            {manage}
          </section>
        )}
      </div>
      </div>
    </div>
  );
}
