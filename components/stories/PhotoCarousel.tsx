"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { VideoFrame } from "@/components/photos/VideoFrame";
import { SignedImg } from "@/components/photos/SignedImg";
import { PhotoLightbox } from "@/components/stories/PhotoLightbox";
import { strings } from "@/lib/strings";

/**
 * An update's photos on top of its card, swiped one by one (Hadar
 * 01/11/2026: the second photo onward sat in a small grid under the text and
 * read as "one photo per update"). Native scroll-snap, no library: it swipes
 * with the finger, in RTL, and works offline with whatever the browser cached.
 *
 * Never cropped (Hadar 05/11/2026): every photo is shown whole. The frame
 * takes the shape of the photo on screen and eases to the next one's as you
 * swipe (Hadar 01/12/2026: a landscape photo after a portrait first one sat
 * in wide black margins). The shape is held between 4:5 (tall) and 16:9
 * (wide) so a very tall photo does not fill the screen; only a photo beyond
 * those gets margins. A slide not loaded yet keeps the last known shape.
 *
 * A short video (00099) is one of the slides: its poster frame with a play
 * button, the video itself only after a tap.
 *
 * A tap on a photo opens it big, on the whole screen (Hadar 24/11/2026).
 *
 * The later slides load only when swiped to, after their link may have run
 * out (15 minutes for a guest): SignedImg signs a failed one again.
 */

const TALLEST = 4 / 5;
const WIDEST = 16 / 9;
const DEFAULT_RATIO = 4 / 3;
const MAX_DOTS = 7;

/** Indexes of the dots to draw: all of them, or a window of MAX_DOTS kept
 *  around the current photo. */
function dotWindow(total: number, current: number): number[] {
  const count = Math.min(total, MAX_DOTS);
  const start = Math.max(0, Math.min(current - Math.floor(count / 2), total - count));
  return Array.from({ length: count }, (_, k) => start + k);
}

/** The frame's shape at a slide: its own, or until it loads the nearest
 *  loaded neighbour's, so the frame does not jump to a default meanwhile. */
function shapeAt(ratios: Record<number, number>, index: number): number {
  for (let d = 0; d <= index + 1; d++) {
    const r = ratios[index - d] ?? ratios[index + d];
    if (r) return r;
  }
  return DEFAULT_RATIO;
}

type Slide = { photoId: string; url: string | null; videoUrl?: string | null };

export function PhotoCarousel({ photos }: { photos: Slide[] }) {
  const shown = photos.filter((p) => Boolean(p.url || p.videoUrl));
  const scroller = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  // the slide the swipe came to rest on: the frame's shape follows this one,
  // never the slide under the finger, since resizing a scroll-snap container
  // mid-swipe leaves iOS stuck between two photos (Hadar 01/12/2026)
  const [settled, setSettled] = useState(0);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // width / height of each slide once its photo (or poster) loads, by index
  const [ratios, setRatios] = useState<Record<number, number>>({});
  // the frame's width in px, to ease its height between shapes
  const [width, setWidth] = useState(0);
  // the slide opened big, or null
  const [big, setBig] = useState<number | null>(null);
  const closeBig = useCallback(() => setBig(null), []);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setWidth(el.clientWidth));
    ro.observe(el);
    return () => {
      ro.disconnect();
      if (settleTimer.current) clearTimeout(settleTimer.current);
    };
  }, []);
  if (shown.length === 0) return null;

  const onSlideLoad = (i: number, img: HTMLImageElement) => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    const r = Math.min(WIDEST, Math.max(TALLEST, img.naturalWidth / img.naturalHeight));
    setRatios((prev) => (prev[i] === r ? prev : { ...prev, [i]: r }));
  };
  const ratio = shapeAt(ratios, settled);

  // RTL scrollLeft runs negative in every engine we ship to; the size is the same
  const onScroll = () => {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    const at = Math.min(shown.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth));
    setIndex(at);
    // no scrollend on older iOS: a short quiet spell after the last scroll
    // event means the swipe (and its momentum) is over
    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      const w = el.clientWidth;
      const target = (el.scrollLeft < 0 ? -1 : 1) * at * w;
      // put the slide exactly in place if the snap stopped short
      if (Math.abs(el.scrollLeft - target) > 1) el.scrollTo({ left: target, behavior: "smooth" });
      setSettled(at);
    }, 140);
  };
  const dots = dotWindow(shown.length, index);

  return (
    <div className="relative border-b border-hairline">
      <div
        ref={scroller}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto bg-sv-paper [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={
          width > 0
            ? { height: Math.round(width / ratio), transition: "height 200ms ease-out" }
            : { aspectRatio: String(ratio) }
        }
      >
        {shown.map((p, i) => {
          const alt =
            shown.length > 1
              ? strings.stories.photoOf.replace("{i}", String(i + 1)).replace("{n}", String(shown.length))
              : "";
          // a cached photo can finish before React listens, hence the ref too
          const slideRef = (img: HTMLImageElement | null) => {
            if (img?.complete) onSlideLoad(i, img);
          };
          if (p.videoUrl) {
            return (
              <VideoFrame
                key={p.photoId}
                poster={p.url}
                src={p.videoUrl}
                alt={alt}
                posterRef={slideRef}
                onPosterLoad={(img) => onSlideLoad(i, img)}
                className="h-full w-full shrink-0 snap-start"
              />
            );
          }
          return (
            <button
              key={p.photoId}
              type="button"
              onClick={() => setBig(i)}
              aria-label={strings.stories.openPhoto}
              className="h-full w-full shrink-0 snap-start cursor-zoom-in"
            >
              <SignedImg
                photoId={p.photoId}
                src={p.url ?? ""}
                alt={alt}
                loading={i === 0 ? "eager" : "lazy"}
                imgRef={slideRef}
                onLoad={(e) => onSlideLoad(i, e.currentTarget)}
                className="h-full w-full object-contain"
              />
            </button>
          );
        })}
      </div>
      {shown.length > 1 && (
        <>
          <span
            className="absolute end-2 top-2 rounded-full bg-black/60 px-2 py-0.5 text-xs font-bold text-white"
            dir="ltr"
          >
            {index + 1}/{shown.length}
          </span>
          {/* Decorative position indicator: swipe moves between photos and the
              counter above carries the accessible position, so these dots are
              not tap targets (the global 44px tap rule made 21 dots overflow).
              With many photos only a sliding window of MAX_DOTS is shown,
              edge dots shrunk to hint there are more. */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-2.5 flex justify-center"
          >
            <div className="flex items-center gap-1 rounded-full bg-black/35 px-1.5 py-1">
              {dots.map((i, k) => {
                const active = i === index;
                const edge = (k === 0 && i > 0) || (k === dots.length - 1 && i < shown.length - 1);
                return (
                  <span
                    key={shown[i].photoId}
                    className={`block rounded-full transition-all duration-200 ${
                      active ? "h-1.5 w-3 bg-white" : edge ? "h-1 w-1 bg-white/60" : "h-1.5 w-1.5 bg-white/60"
                    }`}
                  />
                );
              })}
            </div>
          </div>
        </>
      )}
      {big !== null && <PhotoLightbox photos={shown} start={big} onClose={closeBig} />}
    </div>
  );
}
