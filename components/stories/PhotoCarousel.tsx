"use client";

import { useCallback, useRef, useState } from "react";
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
 * Never cropped (Hadar 05/11/2026): every photo is shown whole. With several
 * photos the frame is a fixed 4:5 portrait, like swiping in the iPhone's
 * Photos: a landscape photo gets margins above and below, and nothing under
 * the photos moves while swiping (Hadar 01/12/2026, after a frame that
 * reshaped per photo made the text jump and left iOS stuck between slides).
 * A single photo takes its own shape, held between 4:5 (tall) and 16:9
 * (wide) so a very tall photo does not fill the screen.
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

type Slide = { photoId: string; url: string | null; videoUrl?: string | null };

export function PhotoCarousel({ photos }: { photos: Slide[] }) {
  const shown = photos.filter((p) => Boolean(p.url || p.videoUrl));
  const scroller = useRef<HTMLDivElement | null>(null);
  const [index, setIndex] = useState(0);
  // width / height of a single photo's frame, from the photo once it loads
  const [singleRatio, setSingleRatio] = useState(DEFAULT_RATIO);
  // the slide opened big, or null
  const [big, setBig] = useState<number | null>(null);
  const closeBig = useCallback(() => setBig(null), []);
  if (shown.length === 0) return null;

  const single = shown.length === 1;
  const onSingleLoad = (img: HTMLImageElement) => {
    if (!img.naturalWidth || !img.naturalHeight) return;
    setSingleRatio(Math.min(WIDEST, Math.max(TALLEST, img.naturalWidth / img.naturalHeight)));
  };
  const ratio = single ? singleRatio : TALLEST;

  // RTL scrollLeft runs negative in every engine we ship to; the size is the same
  const onScroll = () => {
    const el = scroller.current;
    if (!el || el.clientWidth === 0) return;
    setIndex(Math.min(shown.length - 1, Math.round(Math.abs(el.scrollLeft) / el.clientWidth)));
  };
  const dots = dotWindow(shown.length, index);

  return (
    <div className="relative border-b border-hairline">
      <div
        ref={scroller}
        onScroll={onScroll}
        className="flex snap-x snap-mandatory overflow-x-auto bg-sv-paper [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        style={{ aspectRatio: String(ratio) }}
      >
        {shown.map((p, i) => {
          const alt =
            shown.length > 1
              ? strings.stories.photoOf.replace("{i}", String(i + 1)).replace("{n}", String(shown.length))
              : "";
          // a cached photo can finish before React listens, hence the ref too
          const slideRef = single
            ? (img: HTMLImageElement | null) => {
                if (img?.complete) onSingleLoad(img);
              }
            : undefined;
          if (p.videoUrl) {
            return (
              <VideoFrame
                key={p.photoId}
                poster={p.url}
                src={p.videoUrl}
                alt={alt}
                posterRef={slideRef}
                onPosterLoad={single ? onSingleLoad : undefined}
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
                onLoad={single ? (e) => onSingleLoad(e.currentTarget) : undefined}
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
