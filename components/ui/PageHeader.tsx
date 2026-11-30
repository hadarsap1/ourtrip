"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

type Box = { top: number; left: number; right: number };

/**
 * A screen's title. Apple polish (30/11/2026): an iOS large title - an
 * optional eyebrow line above it (a date, "יום 25 מתוך 230"), the 36px h1, an
 * optional muted subtitle under it and an optional element on the inline end
 * (a pill button, the SOS button, an avatar).
 *
 * When the large title scrolls out of <main>, a compact glass bar with the
 * same title fades in over the top of <main> (iOS navigation bar). It is
 * decorative - the real h1 stays in the page - so it is aria-hidden.
 */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  end,
  compactTitle,
  className = "",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  end?: ReactNode;
  /** The compact bar's text when the title is not plain text; false hides the bar. */
  compactTitle?: ReactNode | false;
  className?: string;
}) {
  const h1Ref = useRef<HTMLHeadingElement>(null);
  const [box, setBox] = useState<Box | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const h1 = h1Ref.current;
    const main = h1?.closest("main");
    if (!h1 || !main || compactTitle === false) return;
    setMounted(true);
    const measure = (): Box => {
      const r = main.getBoundingClientRect();
      return { top: r.top, left: r.left, right: window.innerWidth - r.right };
    };
    const io = new IntersectionObserver(
      ([entry]) => {
        // gone above the top of <main>, not merely below the fold
        const above = !entry.isIntersecting && entry.boundingClientRect.top < entry.rootBounds!.top + 1;
        setBox(above ? measure() : null);
      },
      { root: main, threshold: 0 },
    );
    io.observe(h1);
    const onResize = () => setBox((b) => (b ? measure() : b));
    window.addEventListener("resize", onResize);
    return () => {
      io.disconnect();
      window.removeEventListener("resize", onResize);
    };
  }, [compactTitle]);

  const compact = compactTitle ?? (typeof title === "string" ? title : null);

  return (
    <header className={`flex items-center justify-between gap-3 ${className}`}>
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="ot-eyebrow mb-0.5">{eyebrow}</div>}
        <h1 ref={h1Ref} className="ot-h1">
          {title}
        </h1>
        {subtitle && <div className="mt-1 text-[15px] font-medium leading-snug text-muted">{subtitle}</div>}
      </div>
      {end && <div className="shrink-0">{end}</div>}
      {mounted &&
        compact &&
        createPortal(
          <div
            aria-hidden="true"
            className={`ot-glass pointer-events-none absolute z-40 flex h-11 items-center justify-center border-x-0 border-t-0 px-14 motion-safe:transition-opacity motion-safe:duration-200 ${
              box ? "opacity-100" : "opacity-0"
            }`}
            style={{ top: box?.top ?? 0, left: box?.left ?? 0, right: box?.right ?? 0 }}
          >
            <span className="truncate text-[17px] font-semibold text-ink">{compact}</span>
          </div>,
          document.body,
        )}
    </header>
  );
}
