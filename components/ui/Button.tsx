import type { ButtonHTMLAttributes, ReactNode } from "react";

// Design system v2 buttons (docs/design/REDESIGN-HANDOFF.md). 48px tall,
// label 16/600. The CSS floor in globals.css guarantees 44×44 anyway.
// Apple polish (30/11/2026): secondary is the iOS "tinted" style (soft brand
// fill, no outline), every variant takes the 0.97 spring on tap.

type Variant = "primary" | "secondary" | "ghost" | "destructive";

const VARIANT: Record<Variant, string> = {
  primary: "bg-sea text-on-sea active:bg-sea-deep",
  secondary: "bg-green-soft text-green active:brightness-95",
  ghost: "bg-transparent text-sea active:bg-sea-tint",
  destructive: "bg-alert text-on-alert active:opacity-90",
};

export function Button({
  variant = "primary",
  loading = false,
  offline = false,
  icon,
  className = "",
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: Variant;
  loading?: boolean;
  /** Needs the network and there is none: stays visible, reads as unavailable. */
  offline?: boolean;
  icon?: ReactNode;
}) {
  const look = offline
    ? "border border-dashed border-line bg-paper-deep text-ink-soft"
    : disabled
      ? // no opacity: it took the label to 2.5:1; ink-soft on paper-deep holds 5.1:1
        "bg-paper-deep text-ink-soft"
      : VARIANT[variant];
  return (
    <button
      type="button"
      {...rest}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={`ot-press inline-flex min-h-[48px] items-center justify-center gap-2 rounded-[14px] px-4 text-base font-semibold ${look} ${className}`}
    >
      {loading ? <Spinner /> : icon}
      {children}
    </button>
  );
}

export function IconButton({
  label,
  children,
  variant = "outline",
  badge,
  className = "",
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Required: icon-only buttons need an accessible name. */
  label: string;
  variant?: "outline" | "ghost" | "filled";
  badge?: number;
}) {
  const look =
    variant === "filled"
      ? "bg-sea text-on-sea"
      : variant === "ghost"
        ? "bg-transparent text-ink"
        : "bg-surface text-ink shadow-soft";
  return (
    <button
      type="button"
      aria-label={badge ? `${label} (${badge})` : label}
      {...rest}
      className={`ot-press relative inline-flex h-11 w-11 items-center justify-center rounded-full ${look} ${className}`}
    >
      {children}
      {badge ? (
        <span
          aria-hidden="true"
          className="absolute -top-1 -end-1 flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-paper bg-alert px-1 text-xs font-bold text-on-alert"
        >
          {badge}
        </span>
      ) : null}
    </button>
  );
}

export function Spinner({ className = "h-[18px] w-[18px]" }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`animate-spin motion-reduce:animate-none ${className}`} fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round">
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}
