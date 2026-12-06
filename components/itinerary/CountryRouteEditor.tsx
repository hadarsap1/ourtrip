"use client";

import { useMemo, useState } from "react";
import { ChevronForwardIcon, PlusIcon, TrashIcon } from "@/components/icons";
import { allCountries, flagEmoji } from "@/lib/countries";
import {
  blockRanges,
  countryLabel,
  countryRoute,
  labelIsCountry,
  planCountryRoute,
  totalBlockDays,
  type CountryBlock,
} from "@/lib/countryRoute";
import { moveLeg } from "@/lib/data/segments";
import { applyCountryChanges } from "@/lib/data/itinerary";
import { formatShortDate, todayISO } from "@/lib/format";
import { strings } from "@/lib/strings";
import type { ItineraryDay } from "@/lib/types";

// The macro route: which country, in which order, for how many days - from
// today on. Lives inside the segments sheet (one place for "edit the route")
// and is the step before splitting a country into towns.
//
// The total is fixed to the days that exist from today, so the only way to
// give a country more days is to take them from another. Nothing after the
// last editable day moves, and no day is left without a country.

export function CountryRouteEditor({
  days,
  dayIdsWithItems,
  onBack,
  onApplied,
  onError,
}: {
  days: ItineraryDay[];
  dayIdsWithItems: Set<string>;
  onBack: () => void;
  onApplied: (updated: number) => void;
  onError: (message: string) => void;
}) {
  const s = strings.segments;
  const route = useMemo(() => countryRoute(days, todayISO()), [days]);
  const [blocks, setBlocks] = useState<CountryBlock[]>(route.blocks);
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [seq, setSeq] = useState(0);

  const capacity = route.window.length;
  const used = totalBlockDays(blocks);
  const changes = planCountryRoute(route, blocks);
  const ranges = blockRanges(route, blocks);
  const itemDays = changes?.filter((c) => dayIdsWithItems.has(c.day.id)).length ?? 0;

  const dayLabel = (n: number) => (n === 1 ? s.dayOne : s.dayCount.replace("{n}", String(n)));

  // The trip's own countries first: adding one back is the common case.
  const countryChoices = useMemo(() => {
    const own = [...new Set(days.map((d) => d.country_code).filter((c): c is string => !!c))];
    const all = allCountries();
    return [
      ...own.map((code) => all.find((c) => c.code === code)).filter((c) => !!c),
      ...all.filter((c) => !own.includes(c.code)),
    ];
  }, [days]);

  function setDays(index: number, next: number) {
    setBlocks((prev) =>
      next <= 0 ? prev.filter((_, i) => i !== index) : prev.map((b, i) => (i === index ? { ...b, days: next } : b))
    );
  }

  function addCountry(code: string) {
    if (!code) return;
    setBlocks((prev) => [...prev, { key: `new-${seq}`, countryCode: code, label: countryLabel(code), days: 1 }]);
    setSeq((n) => n + 1);
    setAdding(false);
  }

  async function apply() {
    if (!changes || changes.length === 0 || busy) return;
    setBusy(true);
    try {
      onApplied(await applyCountryChanges(changes));
    } catch {
      onError(strings.common.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={onBack}
        className="mb-3 inline-flex min-h-[44px] items-center gap-1 text-sm font-semibold text-sea"
      >
        <ChevronForwardIcon className="h-3.5 w-3.5 rotate-180" />
        {s.back}
      </button>

      <p className="mb-3 text-sm leading-relaxed text-ink-soft">{s.countriesIntro}</p>

      <div className="mb-4 rounded-xl border border-line bg-paper-deep px-3.5 py-2.5">
        <p className="text-sm font-bold text-ink">
          {s.countriesSum.replace("{n}", String(used)).replace("{total}", String(capacity))}
        </p>
        {used < capacity && (
          <p className="mt-0.5 text-xs text-ink-soft">{s.countriesMore.replace("{n}", String(capacity - used))}</p>
        )}
        {used > capacity && (
          <p className="mt-0.5 text-xs font-semibold text-alert">
            {s.countriesLess.replace("{n}", String(used - capacity))}
          </p>
        )}
      </div>

      <ul className="space-y-2">
        {blocks.map((block, index) => {
          const range = ranges.get(block.key);
          return (
            <li key={block.key} className="rounded-xl bg-surface p-3 shadow-soft">
              <div className="flex items-center gap-2">
                <span className="text-xl leading-none" aria-hidden>
                  {flagEmoji(block.countryCode ?? "")}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">
                    {countryLabel(block.countryCode) || s.unlabelled}
                  </span>
                  {!labelIsCountry(block.label, block.countryCode) && (
                    <span className="block truncate text-xs text-ink-soft">{block.label}</span>
                  )}
                </span>
                <button
                  type="button"
                  onClick={() => setBlocks((p) => moveLeg(p, index, -1))}
                  disabled={index === 0}
                  aria-label={s.moveUp}
                  className="grid h-11 w-11 place-items-center rounded-xl text-ink-soft disabled:opacity-30"
                >
                  <ChevronForwardIcon className="h-3.5 w-3.5 rotate-90" />
                </button>
                <button
                  type="button"
                  onClick={() => setBlocks((p) => moveLeg(p, index, 1))}
                  disabled={index === blocks.length - 1}
                  aria-label={s.moveDown}
                  className="grid h-11 w-11 place-items-center rounded-xl text-ink-soft disabled:opacity-30"
                >
                  <ChevronForwardIcon className="h-3.5 w-3.5 -rotate-90" />
                </button>
              </div>

              <div className="mt-2 flex items-center justify-between gap-2">
                {/* DD/MM only: with the year the range was cut off at 390px
                    (iPhone, 06/12/2026). The order of the list says the year. */}
                <span className="min-w-0 whitespace-nowrap text-xs text-ink-soft" dir="ltr">
                  {range ? `${formatShortDate(range.from)} - ${formatShortDate(range.to)}` : ""}
                </span>
                <span className="flex shrink-0 items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setDays(index, 0)}
                    aria-label={s.countriesRemove}
                    className="grid h-11 w-11 place-items-center rounded-xl text-ink-faint active:bg-paper-deep"
                  >
                    <TrashIcon className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setDays(index, Math.max(1, block.days - 1))}
                    disabled={block.days <= 1}
                    aria-label={s.oneLess}
                    className="grid h-11 w-11 place-items-center rounded-xl bg-paper-deep text-lg font-bold text-ink-soft active:bg-line disabled:opacity-30"
                  >
                    −
                  </button>
                  <span className="min-w-[3.5rem] text-center text-sm font-bold text-ink">{dayLabel(block.days)}</span>
                  <button
                    type="button"
                    onClick={() => setDays(index, block.days + 1)}
                    aria-label={s.oneMore}
                    className="grid h-11 w-11 place-items-center rounded-xl bg-sea text-on-sea active:bg-sea-deep"
                  >
                    <PlusIcon className="h-4 w-4" />
                  </button>
                </span>
              </div>
            </li>
          );
        })}
      </ul>

      {adding ? (
        <select
          autoFocus
          defaultValue=""
          onChange={(e) => addCountry(e.target.value)}
          onBlur={() => setAdding(false)}
          aria-label={s.countriesPick}
          className="mt-3 min-h-[48px] w-full rounded-xl border border-line bg-surface px-3 text-ink"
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
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="mt-3 flex min-h-[48px] w-full items-center justify-center gap-1.5 rounded-xl bg-surface text-sm font-semibold text-sea shadow-soft ot-press"
        >
          <PlusIcon className="h-4 w-4" />
          {s.countriesAdd}
        </button>
      )}

      <ul className="mt-4 space-y-1 text-xs text-ink-soft">
        {itemDays > 0 && (
          <li className="font-semibold text-alert">{s.countriesItems.replace("{n}", String(itemDays))}</li>
        )}
        <li>{s.countriesTowns}</li>
        <li>{s.countriesBookings}</li>
      </ul>

      <button
        type="button"
        onClick={() => void apply()}
        disabled={busy || !changes || changes.length === 0}
        className="mt-4 min-h-[48px] w-full rounded-xl bg-sea px-4 font-bold text-on-sea active:bg-sea-deep disabled:opacity-40"
      >
        {busy ? strings.common.loading : changes && changes.length === 0 ? s.countriesNoChange : s.countriesApply}
      </button>
    </>
  );
}
