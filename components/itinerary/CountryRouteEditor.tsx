"use client";

import { useMemo, useState } from "react";
import { Sheet } from "@/components/Sheet";
import { ChevronForwardIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { allCountries, flagEmoji } from "@/lib/countries";
import { countryTone } from "@/lib/countryColor";
import {
  blockStarts,
  countryLabel,
  countryRoute,
  insertAfter,
  labelBeyondCountry,
  planCountryRoute,
  removeBlock,
  setBlockEnd,
  setBlockStart,
  swapBlock,
  type CountryBlock,
} from "@/lib/countryRoute";
import { applyCountryChanges } from "@/lib/data/itinerary";
import { formatShortDate, todayISO } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { ItineraryDay } from "@/lib/types";

// The macro route, edited by dates (iPhone feedback 06/12/2026: the first
// version, a stepper per country with a fixed total, was crowded and +1 only
// produced a "too many days" warning).
//
// The whole trip from today is a coloured bar; below it, one quiet row per
// country. Tapping a country opens its two dates. Moving a date moves the
// border with the neighbour, so the total stays and nothing can overlap.
// Nothing is written until "save".

type BookingSpan = { start_date: string | null; end_date: string | null; status: string };

export function CountryRouteEditor({
  open,
  days,
  dayIdsWithItems,
  bookings,
  onBack,
  onClose,
  onApplied,
  onError,
}: {
  open: boolean;
  days: ItineraryDay[];
  dayIdsWithItems: Set<string>;
  bookings: BookingSpan[];
  onBack: () => void;
  onClose: () => void;
  onApplied: (updated: number) => void;
  onError: (message: string) => void;
}) {
  const s = strings.segments;
  const route = useMemo(() => countryRoute(days, todayISO()), [days]);
  const [blocks, setBlocks] = useState<CountryBlock[]>(route.blocks);
  const [selected, setSelected] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seq, setSeq] = useState(0);

  const win = route.window;
  const total = win.length;
  const starts = blockStarts(blocks);
  const changes = planCountryRoute(route, blocks) ?? [];
  const changedDates = new Set(changes.map((c) => c.day.date));
  const itemDays = changes.filter((c) => dayIdsWithItems.has(c.day.id)).length;
  const bookingHits = bookings.filter((b) => {
    if (b.status === "cancelled" || !b.start_date) return false;
    const end = b.end_date ?? b.start_date;
    for (const d of changedDates) if (d >= b.start_date && d <= end) return true;
    return false;
  }).length;

  const dayLabel = (n: number) => (n === 1 ? s.dayOne : s.dayCount.replace("{n}", String(n)));
  const dateAt = (i: number) => win[Math.max(0, Math.min(i, total - 1))]?.date ?? "";
  /** Window index of a picked date - the first day on or after it. */
  const indexOf = (date: string) => {
    const i = win.findIndex((d) => d.date >= date);
    return i === -1 ? total - 1 : i;
  };

  // The trip's own countries first: going back to one is the common case.
  const countryChoices = useMemo(() => {
    const own = [...new Set(days.map((d) => d.country_code).filter((c): c is string => !!c))];
    const all = allCountries();
    return [
      ...own.map((code) => all.find((c) => c.code === code)).filter((c) => !!c),
      ...all.filter((c) => !own.includes(c.code)),
    ];
  }, [days]);

  function addAfter(index: number, code: string) {
    setAdding(false);
    if (!code) return;
    const key = `new-${seq}`;
    const next = insertAfter(blocks, index, code, key);
    if (!next) return;
    setSeq((n) => n + 1);
    setBlocks(next);
    setSelected(key);
  }

  async function apply() {
    if (changes.length === 0 || busy) return;
    setBusy(true);
    try {
      onApplied(await applyCountryChanges(changes));
    } catch {
      onError(strings.common.error);
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <div className="flex items-center gap-3">
      <button
        type="button"
        onClick={() => void apply()}
        disabled={busy || changes.length === 0}
        className="min-h-[48px] flex-1 rounded-xl bg-sea px-4 font-bold text-on-sea active:bg-sea-deep disabled:opacity-40"
      >
        {busy
          ? strings.common.loading
          : changes.length === 0
            ? s.countriesNoChange
            : `${s.countriesApply} · ${s.countriesChanged.replace("{n}", String(changes.length))}`}
      </button>
      {changes.length > 0 && (
        <button
          type="button"
          onClick={() => {
            setBlocks(route.blocks);
            setSelected(null);
          }}
          className="min-h-[48px] rounded-xl bg-surface px-4 text-sm font-semibold text-ink-soft shadow-soft ot-press"
        >
          {s.countriesReset}
        </button>
      )}
    </div>
  );

  return (
    <Sheet open={open} onClose={onClose} title={s.countriesTitle} footer={footer}>
      <button
        type="button"
        onClick={onBack}
        className="mb-2 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-sea"
      >
        <ChevronForwardIcon className="h-3.5 w-3.5 rotate-180" />
        {s.back}
      </button>

      <p className="mb-4 text-sm leading-relaxed text-ink-soft">{s.countriesIntro}</p>

      {/* The whole trip at a glance. In RTL the bar reads right to left, like the list. */}
      <div className="mb-1 flex h-12 overflow-hidden rounded-xl" role="group" aria-label={s.countriesTitle}>
        {blocks.map((b) => {
          const tone = countryTone(b.countryCode);
          const isSel = selected === b.key;
          return (
            <button
              key={b.key}
              type="button"
              onClick={() => setSelected(isSel ? null : b.key)}
              aria-label={`${countryLabel(b.countryCode)} · ${dayLabel(b.days)}`}
              aria-pressed={isSel}
              style={{ flexGrow: b.days, flexBasis: 0, background: tone.bg, color: tone.on }}
              className={`relative grid min-w-[6px] place-items-center border-s border-surface text-base transition-opacity first:border-s-0 ${
                selected && !isSel ? "opacity-45" : ""
              }`}
            >
              {b.days / total > 0.07 && <span aria-hidden>{flagEmoji(b.countryCode ?? "")}</span>}
            </button>
          );
        })}
      </div>
      <div className="mb-4 flex justify-between text-[11px] text-ink-faint">
        <span>
          {s.countriesToday} {formatShortDate(dateAt(0))}
        </span>
        <span>{formatShortDate(dateAt(total - 1))}</span>
      </div>

      <ul className="divide-y divide-hairline overflow-hidden rounded-xl bg-surface shadow-soft">
        {blocks.map((b, index) => {
          const isSel = selected === b.key;
          const first = starts[index];
          const last = first + b.days - 1;
          const tone = countryTone(b.countryCode);
          return (
            <li key={b.key}>
              <button
                type="button"
                onClick={() => {
                  setSelected(isSel ? null : b.key);
                  setAdding(false);
                }}
                aria-expanded={isSel}
                className={`flex min-h-[60px] w-full items-center gap-3 px-3.5 py-2.5 text-start ${
                  isSel ? "bg-paper-deep" : "active:bg-paper-deep"
                }`}
              >
                <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: tone.bg }} aria-hidden />
                <span className="text-xl leading-none" aria-hidden>
                  {flagEmoji(b.countryCode ?? "")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">
                    {countryLabel(b.countryCode) || s.unlabelled}
                  </span>
                  <span className="block truncate text-xs text-ink-soft">
                    {/* each date isolated and RLM marks around the dash, so the range reads
                        right to left, start first, even with no Hebrew on the line */}
                    {"\u200f"}
                    <bdi>{formatShortDate(dateAt(first))}</bdi>
                    {"\u200f - \u200f"}
                    <bdi>{formatShortDate(dateAt(last))}</bdi>
                    {labelBeyondCountry(b.label, b.countryCode) && ` · ${labelBeyondCountry(b.label, b.countryCode)}`}
                  </span>
                </span>
                <span className="shrink-0 rounded-full bg-paper-deep px-2.5 py-1 text-xs font-bold text-ink-soft">
                  {dayLabel(b.days)}
                </span>
              </button>

              {isSel && (
                <div className="space-y-3 bg-paper-deep px-3.5 pb-3.5">
                  <div className="grid grid-cols-2 gap-2">
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-soft">{s.countriesArrive}</span>
                      <input
                        type="date"
                        value={dateAt(first)}
                        disabled={index === 0}
                        min={index > 0 ? dateAt(starts[index - 1] + 1) : undefined}
                        max={dateAt(last)}
                        onChange={(e) => e.target.value && setBlocks((p) => setBlockStart(p, index, indexOf(e.target.value)))}
                        className="min-h-[48px] w-full rounded-xl border border-line bg-surface px-3 text-ink disabled:opacity-50"
                      />
                      {index === 0 && <span className="mt-1 block text-[11px] text-ink-faint">{s.countriesFixedStart}</span>}
                    </label>
                    <label className="block">
                      <span className="mb-1 block text-xs font-semibold text-ink-soft">{s.countriesLeave}</span>
                      <input
                        type="date"
                        value={dateAt(last)}
                        disabled={index === blocks.length - 1}
                        min={dateAt(first)}
                        max={index < blocks.length - 1 ? dateAt(starts[index + 1] + blocks[index + 1].days - 2) : undefined}
                        onChange={(e) => e.target.value && setBlocks((p) => setBlockEnd(p, index, indexOf(e.target.value)))}
                        className="min-h-[48px] w-full rounded-xl border border-line bg-surface px-3 text-ink disabled:opacity-50"
                      />
                      {index === blocks.length - 1 && (
                        <span className="mt-1 block text-[11px] text-ink-faint">{s.countriesFixedEnd}</span>
                      )}
                    </label>
                  </div>

                  <div className="grid grid-cols-4 gap-2">
                    <ActionButton
                      label={s.countriesEarlier}
                      disabled={index === 0}
                      onClick={() => setBlocks((p) => swapBlock(p, index, -1))}
                      icon={<ChevronForwardIcon className="h-3.5 w-3.5 rotate-90" />}
                    />
                    <ActionButton
                      label={s.countriesLater}
                      disabled={index === blocks.length - 1}
                      onClick={() => setBlocks((p) => swapBlock(p, index, 1))}
                      icon={<ChevronForwardIcon className="h-3.5 w-3.5 -rotate-90" />}
                    />
                    <ActionButton
                      label={s.countriesAddAfter}
                      disabled={b.days < 2}
                      onClick={() => setAdding((on) => !on)}
                      icon={<PlusIcon className="h-4 w-4" />}
                    />
                    <ActionButton
                      label={s.countriesRemove}
                      disabled={blocks.length <= 1}
                      tone="alert"
                      onClick={() => {
                        setBlocks((p) => removeBlock(p, index));
                        setSelected(null);
                      }}
                      icon={<TrashIcon className="h-4 w-4" />}
                    />
                  </div>
                  {b.days < 2 && <p className="text-[11px] text-ink-faint">{s.countriesTooShort}</p>}

                  {adding && (
                    <select
                      autoFocus
                      defaultValue=""
                      onChange={(e) => addAfter(index, e.target.value)}
                      aria-label={s.countriesPick}
                      className="min-h-[48px] w-full rounded-xl border border-line bg-surface px-3 text-ink"
                    >
                      <option value="" disabled>
                        {s.countriesPick}
                      </option>
                      {countryChoices.map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.flag} {c.he}
                        </option>
                      ))}
                    </select>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {(itemDays > 0 || bookingHits > 0) && (
        <ul className="mt-3 space-y-1 text-xs font-semibold text-alert">
          {itemDays > 0 && <li>{s.countriesItems.replace("{n}", String(itemDays))}</li>}
          {bookingHits > 0 && <li>{s.countriesBookings.replace("{n}", String(bookingHits))}</li>}
        </ul>
      )}
    </Sheet>
  );
}

function ActionButton({
  label,
  icon,
  disabled,
  tone,
  onClick,
}: {
  label: string;
  icon: React.ReactNode;
  disabled?: boolean;
  tone?: "alert";
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`flex min-h-[56px] flex-col items-center justify-center gap-1 rounded-xl bg-surface text-[11px] font-semibold shadow-soft ot-press disabled:opacity-30 ${
        tone === "alert" ? "text-alert" : "text-ink-soft"
      }`}
    >
      {icon}
      {label}
    </button>
  );
}
