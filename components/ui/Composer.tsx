"use client";

import Link from "next/link";
import { useId, type FormEvent, type ReactNode, type Ref } from "react";
import { SendIcon } from "@/components/icons";
import { strings } from "@/lib/strings";

/**
 * The pill composer. Apple polish (30/11/2026): one capsule on surface with
 * the send circle inside it, as in Messages. The arrow mirrors in RTL
 * (SendIcon).
 */
export function Composer({
  value,
  onChange,
  onSubmit,
  placeholder,
  label,
  disabled = false,
  inputRef,
  maxLength,
  above,
  multiline = false,
}: {
  value: string;
  onChange: (value: string) => void;
  onSubmit: (e: FormEvent) => void;
  placeholder: string;
  /** the field's accessible name */
  label: string;
  disabled?: boolean;
  inputRef?: Ref<HTMLTextAreaElement>;
  maxLength?: number;
  /** a reply-to line or similar, inside the form above the row */
  above?: ReactNode;
  multiline?: boolean;
}) {
  const id = useId();
  return (
    <form onSubmit={onSubmit} className="space-y-2">
      {above}
      <div className="flex items-end gap-1.5 rounded-[24px] bg-surface p-1.5 ps-1 shadow-soft focus-within:ring-2 focus-within:ring-green/40">
        <label className="sr-only" htmlFor={id}>
          {label}
        </label>
        <textarea
          id={id}
          ref={inputRef}
          rows={1}
          value={value}
          maxLength={maxLength}
          onChange={(e) => onChange(e.target.value)}
          onKeyDown={(e) => {
            // Enter sends on one line; Shift+Enter (or multiline) breaks
            if (!multiline && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          placeholder={placeholder}
          className="max-h-32 min-h-[40px] min-w-0 flex-1 resize-none bg-transparent px-3 py-[8px] leading-6 text-ink placeholder:text-muted focus:outline-none"
        />
        <button
          type="submit"
          disabled={disabled || !value.trim()}
          aria-label={strings.composer.send}
          className="ot-press grid h-10 w-10 shrink-0 place-items-center rounded-full bg-green text-on-green disabled:bg-track disabled:text-ink-faint"
        >
          <SendIcon className="h-[19px] w-[19px]" strokeWidth={2.4} />
        </button>
      </div>
    </form>
  );
}

/** The home shortcut: looks like the composer, is a link to the chat. */
export function ComposerLink({ href, label, cta }: { href: string; label: string; cta: string }) {
  return (
    <Link
      href={href}
      className="ot-press flex min-h-[52px] items-center justify-between gap-3 rounded-full bg-surface py-1.5 pe-1.5 ps-[18px] shadow-soft"
    >
      <span className="min-w-0 truncate text-base text-muted">{label}</span>
      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-green text-on-green">
        <SendIcon className="h-[19px] w-[19px]" strokeWidth={2.4} />
        <span className="sr-only">{cta}</span>
      </span>
    </Link>
  );
}
