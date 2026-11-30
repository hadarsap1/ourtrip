"use client";

import { useState, useSyncExternalStore } from "react";
import { SegmentedControl } from "@/components/SegmentedControl";
import { formatMoney } from "@/lib/format";
import { readFxStore } from "@/lib/fxCache";
import { strings } from "@/lib/strings";
import type { Booking, BudgetCategory, Expense, ItineraryDay } from "@/lib/types";
import { BudgetInsights, type PaceInfo } from "./BudgetInsights";
import { categoryLook } from "./categoryLook";

const t = strings.budgetV2;
const ils = (n: number) => formatMoney(Math.round(n), "ILS");
const noop = () => () => {};

function ratesStamp(): string | null {
  const at = readFxStore().updatedAt;
  if (!at) return null;
  const d = new Date(at);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/**
 * Budget v2 (Phase 2.4), behind the budgetV2 flag: "left today" hero with a
 * 14-day sparkline, then categories as rings or the insights (per country,
 * everyday vs specific, cash - DECISIONS #59), and the offline FX stamp. Everything is derived from
 * the same expenses/categories the screen already loaded (cache-first), plus
 * the itinerary days for the country view - so it all renders offline.
 */
export function BudgetV2({
  categories,
  expenses,
  rawExpenses,
  days,
  bookings,
  onPickCategory,
  selectedId,
  pace,
  totalBudget,
}: {
  categories: BudgetCategory[];
  /** Counted: each withdrawal reduced by what was itemized out of it. */
  expenses: Expense[];
  /** As entered, for the insights (they split the cash themselves). */
  rawExpenses: Expense[];
  days: ItineraryDay[];
  bookings: Booking[];
  /** Tapping a category filters the expense list; editing one is in Settings. */
  onPickCategory: (c: BudgetCategory) => void;
  selectedId: string | null;
  /** Pace and projection - moved here from the main screen (17/11/2026). */
  pace: PaceInfo;
  /** The target set in Settings, null when none; shown as one quiet line. */
  totalBudget: number | null;
}) {
  const [tab, setTab] = useState<"categories" | "insights">("categories");
  const stamp = useSyncExternalStore(noop, ratesStamp, () => null);

  const spentTotal = expenses.reduce((sum, e) => sum + e.amount_ils, 0);
  // Everything paid in cash: the withdrawals (what is left of them, i.e. the
  // unitemised cash) plus the purchases marked "paid in cash".
  const cashTotal = expenses
    .filter((e) => e.is_cash_withdrawal || e.paid_in_cash)
    .reduce((sum, e) => sum + e.amount_ils, 0);
  const spentBy = new Map<string, number>();
  for (const e of expenses) spentBy.set(e.category_id, (spentBy.get(e.category_id) ?? 0) + e.amount_ils);

  return (
    <div className="space-y-3">
      {/* hero: one number (what is left), and the two it comes from. The
          14-day sparkline and "today" line went: Sivan could not read the
          screen (17/11/2026), and neither answered a question she asks. */}
      {/* Apple polish (30/11/2026): the hero on the postcard sage - what was
          spent as the one big number, the cash part beside it, the target as
          a quiet line. Still no "what is left" (Hadar 24/11/2026). */}
      <section className="ot-band relative overflow-hidden rounded-[26px] px-5 pt-4 pb-4 shadow-[var(--shadow-hero)]">
        <span aria-hidden="true" className="pointer-events-none absolute -end-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
        <dl className="relative">
          <dt className="text-[0.8125rem] font-medium text-white/80">{t.spentTotal}</dt>
          <dd className="mt-0.5 text-[2.5rem] font-semibold leading-none tracking-tight tabular-nums">
            <bdi>{ils(spentTotal)}</bdi>
          </dd>
          <div className="mt-3 flex items-baseline justify-between gap-3 text-[0.9375rem] text-white/90">
            <dt>{t.cashTotal}</dt>
            <dd className="text-[1.0625rem] font-semibold tabular-nums text-white">
              <bdi>{ils(cashTotal)}</bdi>
            </dd>
          </div>
        </dl>
        {totalBudget != null && totalBudget > 0 && (
          <p className="relative mt-2.5 border-t border-white/20 pt-2 text-[0.8125rem] text-white/80">
            {t.targetLine.split("{amount}")[0]}
            <bdi>{ils(totalBudget)}</bdi>
          </p>
        )}
      </section>

      <SegmentedControl
        ariaLabel={t.tabsLabel}
        value={tab}
        onChange={setTab}
        options={[
          { value: "categories", label: t.tabCategories },
          { value: "insights", label: t.tabInsights },
        ]}
      />

      {tab === "categories" ? (
        // an inset grouped list: icon tile, name, its share of the spending
        // as a thin bar, the sum (Apple polish). Tapping still filters.
        <ul className="ot-group">
          {categories.map((c) => {
            const { Icon, tone } = categoryLook(c.key);
            const sum = spentBy.get(c.id) ?? 0;
            const share = spentTotal > 0 ? Math.max(0, Math.min(1, sum / spentTotal)) : 0;
            return (
              <li key={c.id}>
                <button
                  type="button"
                  onClick={() => onPickCategory(c)}
                  aria-pressed={selectedId === c.id}
                  className={`ot-row min-h-[60px] ${selectedId === c.id ? "bg-green-soft" : ""}`}
                >
                  <span className={`ot-tile ${tone}`}>
                    <Icon strokeWidth={2.1} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-baseline justify-between gap-3">
                      <span className="min-w-0 truncate text-[1.0625rem] text-ink">{c.label_he}</span>
                      <span className="shrink-0 text-[1.0625rem] font-semibold tabular-nums text-ink">
                        <bdi>{ils(sum)}</bdi>
                      </span>
                    </span>
                    <span aria-hidden="true" className="mt-1.5 block h-1 overflow-hidden rounded-full bg-track">
                      <span className={`block h-full rounded-full ${tone}`} style={{ width: `${share * 100}%` }} />
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <BudgetInsights categories={categories} expenses={rawExpenses} days={days} bookings={bookings} pace={pace} />
      )}

      <p className="text-center text-xs text-ink-soft">{stamp ? t.ratesUpdated.replace("{when}", stamp) : t.ratesNever}</p>
    </div>
  );
}
