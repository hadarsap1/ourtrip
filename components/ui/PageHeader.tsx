import type { ReactNode } from "react";

/**
 * A screen's title. Apple polish (30/11/2026): an iOS large title - an
 * optional eyebrow line above it (a date, "יום 25 מתוך 230"), the 36px h1, an
 * optional muted subtitle under it and an optional element on the inline end
 * (a pill button, the SOS button, an avatar). The compact bar that appears
 * when the title scrolls away is global (components/CompactTitle.tsx).
 */
export function PageHeader({
  title,
  subtitle,
  eyebrow,
  end,
  className = "",
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  eyebrow?: ReactNode;
  end?: ReactNode;
  className?: string;
}) {
  return (
    <header className={`flex items-center justify-between gap-3 ${className}`}>
      <div className="min-w-0 flex-1">
        {eyebrow && <div className="ot-eyebrow mb-0.5">{eyebrow}</div>}
        <h1 className="ot-h1">{title}</h1>
        {subtitle && <div className="mt-1 text-[0.9375rem] font-medium leading-snug text-muted">{subtitle}</div>}
      </div>
      {end && <div className="shrink-0">{end}</div>}
    </header>
  );
}
