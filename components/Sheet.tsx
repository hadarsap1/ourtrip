"use client";

import { useEffect, useId, useRef, useState, type PointerEvent } from "react";
import { strings } from "@/lib/strings";

// Mobile-first bottom sheet used by all Sprint 2 forms and pickers.
//
// It declares `aria-modal="true"`, so it has to behave like one. Measured on
// the running app (QA 2026-09-05) it did not: Escape left the sheet open, Tab
// walked straight out of it and into the page behind (after 3 stops on
// /checklists), and the page behind kept scrolling under the overlay. On a
// phone the last one is what you actually feel - a flick meant for a long
// sheet drags the screen underneath instead.

/** Everything that can take focus inside the sheet, in DOM order. */
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

// Two sheets can be open at once (ItineraryScreen hands a saved booking on to
// the expense prompt). Only the last one opened owns Escape and the scroll
// lock, so one Escape closes one sheet and the page stays frozen until the
// last of them is gone.
const stack: symbol[] = [];

/** Drag down past this share of the sheet's height, or flick, to close it. */
const DISMISS_SHARE = 0.25;
const DISMISS_VELOCITY = 0.5; // px/ms

/** Whether a downward drag that ended here closes the sheet. Pure for tests. */
export function shouldDismiss(dragged: number, height: number, velocity: number): boolean {
  if (dragged <= 0) return false;
  return velocity > DISMISS_VELOCITY || dragged > height * DISMISS_SHARE;
}

/**
 * The element that actually scrolls behind a sheet. The body never scrolls
 * (app/layout.tsx): <main> does, so that is what has to be frozen.
 */
function scroller(): HTMLElement {
  return document.querySelector("main") ?? document.body;
}

export function Sheet({
  open,
  onClose,
  title,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
  /** Actions pinned under the scrolling body (save / cancel). Rendered
   *  outside the scroll container, so it never floats over the fields: a
   *  sticky footer inside the scroller sat ~110px above the bottom edge on
   *  iOS Safari, with fields showing beneath it (QA 05/12/2026). */
  footer?: React.ReactNode;
}) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  // Swipe to dismiss (Apple review 30/11/2026, HIG Sheets: "Support swiping
  // to dismiss a sheet"). The grabber and the title row are the handle, so a
  // drag inside a long form still scrolls the form.
  const [dragY, setDragY] = useState(0);
  const drag = useRef<{ startY: number; lastY: number; lastT: number; v: number } | null>(null);

  function onHandleDown(e: PointerEvent<HTMLDivElement>) {
    // the close button keeps its own tap
    if ((e.target as Element).closest("button")) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { startY: e.clientY, lastY: e.clientY, lastT: e.timeStamp, v: 0 };
  }
  function onHandleMove(e: PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d) return;
    const dt = e.timeStamp - d.lastT || 1;
    d.v = (e.clientY - d.lastY) / dt;
    d.lastY = e.clientY;
    d.lastT = e.timeStamp;
    setDragY(Math.max(0, e.clientY - d.startY));
  }
  function onHandleUp() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    const height = dialogRef.current?.offsetHeight ?? 0;
    if (shouldDismiss(dragY, height, d.v)) onCloseRef.current();
    setDragY(0);
  }

  // onClose is read from a ref so the key/scroll effect below does not tear
  // down and re-run every time the parent re-renders with a new closure.
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return;

    // Whoever opened the sheet gets focus back when it closes, so a keyboard
    // user is not dumped at the top of the document.
    const opener = document.activeElement as HTMLElement | null;
    const id = Symbol("sheet");
    stack.push(id);
    const isTop = () => stack[stack.length - 1] === id;

    // Escape closes, and Tab cycles inside the sheet instead of leaving it.
    function onKeyDown(event: KeyboardEvent) {
      if (!isTop()) return;
      if (event.key === "Escape") {
        onCloseRef.current();
        return;
      }
      if (event.key !== "Tab") return;

      const dialog = dialogRef.current;
      if (!dialog) return;
      const stops = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => el.offsetParent !== null || el === document.activeElement
      );
      if (stops.length === 0) return;

      const first = stops[0];
      const last = stops[stops.length - 1];
      const active = document.activeElement;

      // Focus that has already escaped (or never arrived) is pulled back in.
      if (!active || !dialog.contains(active)) {
        event.preventDefault();
        first.focus();
        return;
      }
      if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      } else if (event.shiftKey && active === first) {
        event.preventDefault();
        last.focus();
      }
    }

    // Scroll lock. The sheet has its own overflow-y, so only the page behind
    // is frozen. That page is <main>, not <body>: the body is one screen tall
    // and never scrolls, so locking it froze nothing (Apple review 30/11/2026).
    // Setting overflow on <main> keeps its scrollTop, so a long page stays put.
    const behind = scroller();
    const previousOverflow = stack.length === 1 ? behind.style.overflow : null;
    behind.style.overflow = "hidden";
    document.addEventListener("keydown", onKeyDown, true);

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      const at = stack.indexOf(id);
      if (at !== -1) stack.splice(at, 1);
      if (stack.length === 0) behind.style.overflow = previousOverflow ?? "";
      opener?.focus?.();
    };
  }, [open]);

  // Keyboard (bug 07/12/2026): on iOS the keyboard shrinks only the visual
  // viewport. The sheet is fixed to the layout viewport, so its lower part,
  // and the field being typed in (the expense note), sat behind the keyboard
  // and nothing could scroll it out. While the keyboard is up, the overlay
  // is sized to the visible area and the focused field is scrolled into it.
  const [visible, setVisible] = useState<{ top: number; height: number } | null>(null);
  useEffect(() => {
    if (!open) return;
    const vv = window.visualViewport;
    if (!vv) return;
    const reveal = () => {
      const el = document.activeElement as HTMLElement | null;
      if (el && dialogRef.current?.contains(el) && el.matches("input, textarea, select, [contenteditable]")) {
        el.scrollIntoView({ block: "nearest" });
      }
    };
    const sync = () => {
      const keyboard = vv.height < window.innerHeight - 1;
      setVisible(keyboard ? { top: vv.offsetTop, height: vv.height } : null);
      if (keyboard) requestAnimationFrame(reveal);
    };
    // focusing another field while the keyboard is already up fires no resize
    const onFocusIn = () => setTimeout(reveal, 50);
    sync();
    vv.addEventListener("resize", sync);
    vv.addEventListener("scroll", sync);
    document.addEventListener("focusin", onFocusIn);
    return () => {
      vv.removeEventListener("resize", sync);
      vv.removeEventListener("scroll", sync);
      document.removeEventListener("focusin", onFocusIn);
    };
  }, [open]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60]"
      style={visible ? { top: visible.top, height: visible.height, bottom: "auto" } : undefined}
    >
      <div
        className="ot-fade-in absolute inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        // iOS sheet (Apple polish 30/11/2026): 28px top corners, a grabber,
        // slides up on a spring
        // overscroll-contain: a flick past the end of the sheet no longer
        // carries on into the page behind it
        className={`ot-sheet-in absolute inset-x-0 bottom-0 max-h-[88%] rounded-t-[28px] bg-surface px-4 pt-2 shadow-2xl ${footer ? "flex flex-col" : "overflow-y-auto overscroll-contain pb-[calc(1.5rem+env(safe-area-inset-bottom))]"} ${dragY === 0 ? "motion-safe:transition-transform motion-safe:duration-[250ms]" : ""}`}
        // translate, not transform: the slide-in animation owns transform
        style={dragY > 0 ? { translate: `0 ${dragY}px` } : undefined}
      >
        <div
          className="-mx-4 -mt-2 touch-none px-4 pt-2"
          onPointerDown={onHandleDown}
          onPointerMove={onHandleMove}
          onPointerUp={onHandleUp}
          onPointerCancel={onHandleUp}
        >
        <div aria-hidden="true" className="mx-auto mb-1.5 h-[5px] w-9 rounded-full bg-track" />
        <div className="mb-4 flex items-center justify-between">
          <h2 id={titleId} className="text-[1.1875rem] font-semibold">
            {title}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={strings.common.close}
            // 44px: it was 32, and it is the only way out of a sheet on a
            // phone besides the backdrop.
            className="group grid h-11 w-11 shrink-0 place-items-center rounded-full text-ink-soft"
          >
            <span className="grid h-[30px] w-[30px] place-items-center rounded-full bg-surface-2 group-active:brightness-95">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              strokeWidth={2.6}
              stroke="currentColor"
              className="h-4 w-4"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
            </span>
          </button>
        </div>
        </div>
        {footer ? (
          <>
            {/* the body scrolls, the header and footer stay put */}
            <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
              {children}
            </div>
            <div className="-mx-4 flex shrink-0 gap-2 border-t border-hairline bg-surface px-4 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))]">
              {footer}
            </div>
          </>
        ) : (
          children
        )}
      </div>
    </div>
  );
}
