"use client";

/**
 * One row of mutually exclusive views. The white pill slides between segments
 * rather than cutting, which makes it read as one control moving instead of
 * three buttons flickering.
 *
 * The indicator is positioned with `inset-inline-start`, not `transform`, so it
 * moves the correct way under RTL without the component having to know which
 * direction the document runs in.
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
}: {
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel?: string;
}) {
  const index = Math.max(
    0,
    options.findIndex((o) => o.value === value)
  );
  const width = 100 / options.length;

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className="relative isolate grid rounded-[12px] bg-track p-[3px]"
      style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0,1fr))` }}
    >
      <span
        aria-hidden="true"
        className="absolute inset-y-[3px] -z-10 rounded-[9px] bg-surface shadow-[0_1px_3px_rgba(0,0,0,0.12),0_1px_1px_rgba(0,0,0,0.04)] transition-[inset-inline-start] duration-[260ms] ease-[cubic-bezier(0.2,0.8,0.2,1)]"
        style={{
          width: `calc(${width}% - 6px)`,
          insetInlineStart: `calc(${index * width}% + 3px)`,
        }}
      />
      {options.map((option) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(option.value)}
            className={`min-h-[44px] rounded-xl px-1 py-2 text-base leading-tight transition-colors ${
              active ? "font-bold text-ink" : "font-medium text-nav-idle"
            }`}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
