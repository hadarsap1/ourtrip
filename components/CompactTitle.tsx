"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

type Bar = { text: string; top: number; left: number; right: number };

/**
 * The iOS navigation bar for every screen (Apple polish, 30/11/2026): when
 * the screen's large title (the first <h1> in <main>) scrolls out of view, a
 * compact glass bar with the same words fades in over the top of <main>.
 * Decorative - the real h1 stays in the page - so it is aria-hidden and
 * never takes a tap. Not on the emergency page, which stays plain.
 */
export function CompactTitle() {
  const pathname = usePathname() ?? "/";
  const [bar, setBar] = useState<Bar | null>(null);

  useEffect(() => {
    const main = document.querySelector("main");
    if (!main || pathname.startsWith("/emergency")) return;
    let io: IntersectionObserver | null = null;
    let watched: Element | null = null;

    const attach = () => {
      // a visible title only: a full-screen map keeps its h1 for screen readers
      const h1 = main.querySelector("h1:not(.sr-only)");
      if (h1 === watched) return;
      io?.disconnect();
      watched = h1;
      if (!h1) return;
      io = new IntersectionObserver(
        ([entry]) => {
          const above = !entry.isIntersecting && entry.boundingClientRect.top < (entry.rootBounds?.top ?? 0) + 1;
          if (!above) return setBar(null);
          const r = main.getBoundingClientRect();
          const text = (h1.textContent ?? "").trim();
          setBar(text ? { text, top: r.top, left: r.left, right: window.innerWidth - r.right } : null);
        },
        { root: main, threshold: 0 },
      );
      io.observe(h1);
    };

    attach();
    // screens render their title after their data loads
    const mo = new MutationObserver(attach);
    mo.observe(main, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io?.disconnect();
      setBar(null);
    };
  }, [pathname]);

  // over the photo grid the bar is solid, not glass: a live blur over
  // hundreds of pictures broke the iPhone PWA's drawing (14/12/2026)
  const solid = pathname.startsWith("/photos");

  return (
    <div
      aria-hidden="true"
      className={`${solid ? "border-b border-hairline bg-paper" : "ot-glass"} pointer-events-none absolute z-40 flex h-11 items-center justify-center border-x-0 border-t-0 px-14 motion-safe:transition-opacity motion-safe:duration-200 lg:hidden ${
        bar ? "opacity-100" : "opacity-0"
      }`}
      style={{ top: bar?.top ?? 0, left: bar?.left ?? 0, right: bar?.right ?? 0, visibility: bar ? "visible" : "hidden" }}
    >
      <span className="truncate text-[1.0625rem] font-semibold text-ink">{bar?.text}</span>
    </div>
  );
}
