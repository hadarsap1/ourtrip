import Link from "next/link";
import type { ComponentType, CSSProperties, ReactNode } from "react";
import { ChevronForwardIcon, type IconProps } from "@/components/icons";

/**
 * iOS inset grouped list (Apple polish, 30/11/2026). A section header in
 * the footnote style, then one rounded card whose rows are split by
 * hairlines that start after the icon tile. Used for menus and queues
 * (More, "waiting for you"), not for content feeds.
 */
export function Group({
  title,
  children,
  className = "",
  inset,
}: {
  title?: ReactNode;
  children: ReactNode;
  className?: string;
  /** where the separators start, when the rows have no icon tile */
  inset?: number;
}) {
  return (
    <section className={className}>
      {title && <h2 className="ot-section">{title}</h2>}
      <ul className="ot-group" style={inset !== undefined ? ({ "--row-inset": `${inset}px` } as CSSProperties) : undefined}>
        {children}
      </ul>
    </section>
  );
}

/**
 * One row: a colored icon tile, the label (and an optional sub line), an
 * optional value or count, and a chevron when it opens something.
 * `tone` is the tile's background class (bg-cat-flight, bg-green …).
 */
export function GroupRow({
  href,
  onClick,
  Icon,
  tone = "bg-green",
  label,
  sub,
  value,
  badge,
  dot,
  dotLabel,
  chevron,
  className = "",
}: {
  href?: string;
  onClick?: () => void;
  Icon?: ComponentType<IconProps>;
  tone?: string;
  label: ReactNode;
  sub?: ReactNode;
  value?: ReactNode;
  badge?: number;
  dot?: boolean;
  dotLabel?: string;
  chevron?: boolean;
  className?: string;
}) {
  const showChevron = chevron ?? Boolean(href || onClick);
  const inner = (
    <>
      {Icon && (
        <span className={`ot-tile ${tone}`}>
          <Icon strokeWidth={2.1} />
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[1.0625rem] leading-snug text-ink">{label}</span>
        {sub && <span className="block truncate text-[0.8125rem] leading-snug text-muted">{sub}</span>}
      </span>
      {value != null && value !== "" && <span className="min-w-0 max-w-[45%] shrink-0 truncate text-[0.9375rem] text-muted tabular-nums">{value}</span>}
      {badge != null && badge > 0 && (
        <span className="ot-badge shrink-0" role="status">
          {badge > 99 ? "99+" : badge}
        </span>
      )}
      {dot && !(badge != null && badge > 0) && (
        <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-coral" role="status" aria-label={dotLabel} />
      )}
      {showChevron && <ChevronForwardIcon className="h-4 w-4 shrink-0 text-ink-faint" />}
    </>
  );
  const cls = `ot-row ${sub ? "min-h-[60px]" : ""} ${className}`;
  return (
    <li>
      {href ? (
        <Link href={href} className={cls}>
          {inner}
        </Link>
      ) : onClick ? (
        <button type="button" onClick={onClick} className={cls}>
          {inner}
        </button>
      ) : (
        <div className={cls}>{inner}</div>
      )}
    </li>
  );
}
