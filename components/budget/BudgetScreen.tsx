"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Toast } from "@/components/Toast";
import { CameraIcon, TicketIcon } from "@/components/icons";
import { getActiveTrip } from "@/lib/data/trip";
import { getTodayCountryCode } from "@/lib/data/today";
import { currencyForCountry } from "@/lib/currencies";
import {
  EXPENSES_CHANGED_EVENT,
  getTripTotalBudget,
  isConnectivityError,
  listCategories,
  listExpenses,
  subscribeBudget,
  updateExpense,
} from "@/lib/data/expenses";
import { listReceipts } from "@/lib/data/receipts";
import { deleteCashAdjustment, listCashAdjustments } from "@/lib/data/cashAdjustments";
import { askConfirm } from "@/components/ConfirmSheet";
import { listBookings } from "@/lib/data/bookings";
import { formatMoney, formatShortDate, todayISO } from "@/lib/format";
import {
  cashWallets,
  cashWithdrawalUses,
  countedExpenses,
  maybeCashExpenseIds,
  pickableCategories,
  resolveBudgetTotals,
  resolveBudgetProgress,
  type CashWallet,
  type CashWithdrawalUse,
} from "@/lib/budget";
import { strings } from "@/lib/strings";
import { queryKeys, readQuery, writeQuery } from "@/lib/offline/queryCache";
import { ScreenSkeleton } from "@/components/ui/Skeleton";
import { tripPosition } from "@/lib/tripDay";
import type { Booking, BudgetCategory, CashAdjustment, Expense, ExpenseReceipt, Trip } from "@/lib/types";
import { ConverterCard } from "./ConverterCard";
import { ExpenseFormSheet } from "./ExpenseFormSheet";
import { CategorySheet } from "./CategorySheet";
import { TotalBudgetSheet } from "./TotalBudgetSheet";
import { CashWalletSheet } from "./CashWalletSheet";
import { QuickLinesSheet } from "./QuickLinesSheet";
import { categoryLook } from "./categoryLook";
import { BudgetV2 } from "./BudgetV2";
import { tripCountries } from "@/lib/budgetInsights";
import { isEnabled } from "@/lib/flags";
import { listDays } from "@/lib/data/itinerary";
import type { ItineraryDay } from "@/lib/types";

function daysBetween(fromISO: string, toISO: string): number {
  return Math.floor(
    (new Date(`${toISO}T12:00:00`).getTime() -
      new Date(`${fromISO}T12:00:00`).getTime()) /
      86_400_000
  );
}

/** A sum as one unit inside a Hebrew sentence: isolated, no line break. */
const unbroken = (sum: string) => `\u2068${sum.replace(/\s/g, "\u00a0")}\u2069`;

/** Under a withdrawal: how much of it the cash expenses used up and what is
 *  left. Under an expense paid in cash: that it came out of the cash. */
function CashNote({
  expense,
  use,
}: {
  expense: Expense;
  use: CashWithdrawalUse | undefined;
}) {
  const s = strings.budget;
  if (expense.is_cash_withdrawal && use) {
    return (
      <span className="block text-sm text-sea-deep">
        {use.used === 0
          ? s.cashWithdrawalTag
          : s.cashWithdrawalSplit
              // each sum isolated (FSI…PDI) and unbreakable (NBSP): inside a
              // Hebrew line "15,490,000 VND" split around its neighbours, or
              // wrapped between number and code, and read
              // "VND 10,280,000 נשאר • VND" on a phone
              .replace("{used}", unbroken(formatMoney(Math.round(use.used), expense.currency)))
              .replace("{left}", unbroken(formatMoney(Math.round(use.left), expense.currency)))}
      </span>
    );
  }
  if (expense.paid_in_cash) {
    return <span className="block text-xs text-sea-deep">{s.paidFromCashTag}</span>;
  }
  return null;
}

/** Expenses answered "not from the cash" (Hadar 26/11/2026), on this phone. */
const NOT_CASH_KEY = "ot.budget.notCash.v1";
function readNotCash(): Set<string> {
  try {
    const raw = window.localStorage.getItem(NOT_CASH_KEY);
    const list: unknown = raw ? JSON.parse(raw) : [];
    return new Set(Array.isArray(list) ? list.filter((x): x is string => typeof x === "string") : []);
  } catch {
    return new Set();
  }
}

/** created_at → the local "2026-11-15" it happened on. */
function localDay(ts: string): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** The cash left, one wallet per currency (00089). Today's currency first,
 *  then the newest; an older wallet only while cash is left in it. Each can
 *  be set by hand to what was counted, and the last correction undone (00092). */
function CashWalletCard({
  wallets,
  localCurrency,
  onEdit,
  onUndo,
}: {
  wallets: CashWallet[];
  localCurrency: string | null;
  onEdit: (wallet: CashWallet) => void;
  onUndo: (adjustmentId: string) => void;
}) {
  const s = strings.budget;
  const ordered = [
    ...wallets.filter((w) => w.currency === localCurrency),
    ...wallets.filter((w) => w.currency !== localCurrency),
  ];
  const shown = ordered.filter((w, i) => i === 0 || w.left > 0);
  if (shown.length === 0) return null;
  const [main, ...rest] = shown;
  const editButton = (w: CashWallet) => (
    <button
      type="button"
      onClick={() => onEdit(w)}
      className="ot-press shrink-0 rounded-full bg-green-soft px-3 py-1 text-xs font-semibold text-green"
    >
      {s.cashWalletEdit}
    </button>
  );
  const adjusted = (w: CashWallet) =>
    w.lastAdjustment && (
      <p className="mt-1 flex flex-wrap items-baseline gap-x-2 text-xs text-ink-soft">
        <bdi>
          {s.cashWalletAdjusted
            .replace("{date}", formatShortDate(localDay(w.lastAdjustment.created_at)))
            .replace("{balance}", formatMoney(Math.round(w.lastAdjustment.balance), w.currency))}
        </bdi>
        <button
          type="button"
          onClick={() => onUndo(w.lastAdjustment!.id)}
          className="font-semibold text-sea-deep underline"
        >
          {s.cashWalletUndo}
        </button>
      </p>
    );
  return (
    <section className="rounded-card bg-surface px-3.5 py-3 shadow-soft">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-bold text-ink">{s.cashWalletTitle}</p>
        {editButton(main)}
      </div>
      <p className="mt-1 text-2xl font-extrabold leading-none text-ink">
        <bdi>{formatMoney(Math.round(main.left), main.currency)}</bdi>
      </p>
      {main.withdrawn > 0 && (
        <p className="mt-1 text-sm text-ink-soft">
          <bdi>{s.cashWalletOf.replace("{withdrawn}", formatMoney(Math.round(main.withdrawn), main.currency))}</bdi>
        </p>
      )}
      {adjusted(main)}
      {rest.length > 0 && (
        <ul className="mt-3 space-y-2 border-t border-hairline pt-2">
          {rest.map((w) => (
            <li key={w.currency}>
              <div className="flex items-center justify-between gap-2 text-sm text-ink">
                <bdi>{formatMoney(Math.round(w.left), w.currency)}</bdi>
                {editButton(w)}
              </div>
              {adjusted(w)}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function BudgetScreen() {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [categories, setCategories] = useState<BudgetCategory[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [receipts, setReceipts] = useState<ExpenseReceipt[]>([]);
  const [adjustments, setAdjustments] = useState<CashAdjustment[]>([]);
  const [editingWallet, setEditingWallet] = useState<CashWallet | null>(null);
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [notCash, setNotCash] = useState<Set<string>>(() => (typeof window === "undefined" ? new Set() : readNotCash()));
  const [markingCash, setMarkingCash] = useState<string | null>(null);

  // "/budget?add=1" (the "+ הוצאה" on the home screen) lands on an open
  // expense form, read once like the stories' "?new=1"; the parameter is then
  // dropped so a reload or back does not reopen it.
  const [expenseForm, setExpenseForm] = useState<{ expense: Expense | null } | null>(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("add") === "1"
      ? { expense: null }
      : null
  );
  // The "add expense" bar is sticky at the bottom of <main>, like the chat's
  // composer: main's bottom room left it floating 80px above the bottom bar,
  // over the figures (QA 15/11/2026). Same switch as MessagesScreen.
  useEffect(() => {
    document.body.dataset.chat = "1";
    return () => {
      delete document.body.dataset.chat;
    };
  }, []);

  // "/budget?day=YYYY-MM-DD" (the home screen's "הוצאות היום" tile) opens the
  // list filtered to that day's expenses; cleared with "הצגת הכל".
  const [dayFilter, setDayFilter] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    const day = new URLSearchParams(window.location.search).get("day");
    return day && /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
  });

  useEffect(() => {
    const url = new URL(window.location.href);
    if (!url.searchParams.has("day")) return;
    url.searchParams.delete("day");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("add") !== "1") return;
    url.searchParams.delete("add");
    window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
  }, []);
  // null = closed; { category: null } = creating a new one.
  const [categoryForm, setCategoryForm] = useState<{
    category: BudgetCategory | null;
  } | null>(null);
  // tapping a category filters the expense list below to it; tap again to clear
  const [filterId, setFilterId] = useState<string | null>(null);
  const listRef = useRef<HTMLElement>(null);
  // arriving from the home tile: bring the day's list into view once loaded
  const scrolledToDay = useRef(false);
  useEffect(() => {
    if (loading || !dayFilter || scrolledToDay.current) return;
    scrolledToDay.current = true;
    requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, [loading, dayFilter]);
  const [editingTotal, setEditingTotal] = useState(false);
  // Owner-only (trip_budget, 00056); null = not set, or not a parent.
  const [totalBudget, setTotalBudget] = useState<number | null>(null);
  const [quickLines, setQuickLines] = useState(false);
  // Today's local currency, so a new expense opens in the money you're holding.
  const [localCurrency, setLocalCurrency] = useState<string | null>(null);
  // Budget v2: itinerary days place each expense in a country.
  const [days, setDays] = useState<ItineraryDay[]>([]);
  // Insights (#59): a booking's dates place what was paid for it in a country.
  const [bookings, setBookings] = useState<Booking[]>([]);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const refresh = useCallback(async (tripId: string) => {
    const [cats, exps, total, recs, bks, adj] = await Promise.all([
      listCategories(tripId),
      listExpenses(tripId),
      // not fatal: with no total the screen derives one from the categories
      getTripTotalBudget(tripId).catch(() => null),
      // not fatal either: the budget works without its receipt photos
      listReceipts(tripId).catch(() => [] as ExpenseReceipt[]),
      // nor its bookings: without them every expense sits on the day it was paid
      listBookings(tripId).catch(() => null),
      // nor its hand corrections of the cash wallet (00092)
      listCashAdjustments(tripId).catch(() => null),
    ]);
    setCategories(cats);
    setExpenses(exps);
    setTotalBudget(total);
    setReceipts(recs);
    if (bks) setBookings(bks);
    if (adj) setAdjustments(adj);
    void writeQuery(queryKeys.budget(tripId), { cats, exps, total, recs, ...(bks ? { bks } : {}), ...(adj ? { adj } : {}) });
  }, []);

  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    let debounce: ReturnType<typeof setTimeout> | null = null;
    let detach = () => {};
    void (async () => {
      const activeTrip = await getActiveTrip();
      if (cancelled || !activeTrip) {
        setLoading(false);
        return;
      }
      setTrip(activeTrip);
      void getTodayCountryCode(activeTrip.id)
        .then((code) => {
          if (!cancelled) setLocalCurrency(currencyForCountry(code));
        })
        .catch(() => {});
      if (isEnabled("budgetV2")) {
        void readQuery<{ days: ItineraryDay[] }>(queryKeys.itinerary(activeTrip.id)).then((hit) => {
          if (!cancelled && hit?.data.days) setDays(hit.data.days);
        });
        void listDays(activeTrip.id)
          .then((d) => {
            if (!cancelled) setDays(d);
          })
          .catch(() => {});
      }
      // Cache-first (F9): last good data paints at once, the network refresh follows.
      const cached = await readQuery<{
        cats: typeof categories;
        exps: typeof expenses;
        total?: number | null;
        recs?: ExpenseReceipt[];
        bks?: Booking[];
        adj?: CashAdjustment[];
      }>(queryKeys.budget(activeTrip.id));
      if (cached && !cancelled) {
        setCategories(cached.data.cats);
        setExpenses(cached.data.exps);
        setTotalBudget(cached.data.total ?? null);
        setReceipts(cached.data.recs ?? []);
        setBookings(cached.data.bks ?? []);
        setAdjustments(cached.data.adj ?? []);
        setLoading(false);
      }
      try {
        await refresh(activeTrip.id);
      } catch {
        // With cached data on screen the offline banner already says why.
        if (!cancelled && !cached) showToast(strings.common.error);
      } finally {
        if (!cancelled) setLoading(false);
      }

      if (cancelled) return; // closed during the awaits: no orphan channel
      // Any change on either device, a capture-button save on this one, or
      // coming back to the app (a backgrounded PWA misses realtime events)
      // → one refetch. Before this the screen showed a new expense only once
      // it was opened again.
      const refetch = () => {
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(() => {
          void refresh(activeTrip.id).catch(() => {});
        }, 250);
      };
      const onVisible = () => {
        if (document.visibilityState === "visible") refetch();
      };
      unsubscribe = subscribeBudget(refetch);
      window.addEventListener(EXPENSES_CHANGED_EVENT, refetch);
      document.addEventListener("visibilitychange", onVisible);
      detach = () => {
        window.removeEventListener(EXPENSES_CHANGED_EVENT, refetch);
        document.removeEventListener("visibilitychange", onVisible);
      };
    })();
    return () => {
      cancelled = true;
      if (debounce) clearTimeout(debounce);
      unsubscribe();
      detach();
    };
  }, [refresh, showToast]);

  const refreshNow = useCallback(() => {
    if (!trip) return;
    void refresh(trip.id).catch(() => showToast(strings.common.error));
  }, [trip, refresh, showToast]);

  if (loading) {
    return <ScreenSkeleton variant="cards" />;
  }

  // ---------- dashboard math ----------
  // A cash withdrawal counts only what the expenses paid in cash in its
  // currency left of it (00089), so that cash is not counted twice. Every sum
  // below runs on `counted`; the expense list shows what was entered.
  const cashUses = cashWithdrawalUses(expenses);
  const wallets = cashWallets(expenses, adjustments);
  const counted = countedExpenses(expenses);
  const maybeCash = maybeCashExpenseIds(expenses);
  const answerNotCash = (id: string) => {
    const next = new Set(notCash).add(id);
    setNotCash(next);
    try {
      window.localStorage.setItem(NOT_CASH_KEY, JSON.stringify([...next]));
    } catch {
      // blocked storage: asked again next time
    }
  };
  const markPaidInCash = async (e: Expense) => {
    setMarkingCash(e.id);
    try {
      await updateExpense(e.id, {
        amount: e.amount,
        currency: e.currency,
        spent_on: e.spent_on,
        category_id: e.category_id,
        description: e.description,
        country_code: e.country_code,
        is_cash_withdrawal: false,
        paid_in_cash: true,
      });
      showToast(strings.budget.maybeCashMarked);
      refreshNow();
    } catch {
      showToast(strings.common.error);
    } finally {
      setMarkingCash(null);
    }
  };
  // The list shows what was entered last on top (Hadar 15/11/2026): sorted by
  // spent_on, a booking paid ahead for next April sat above today's coffee.
  const byEntry = [...expenses].sort(
    (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
  );
  const listed = byEntry
    .filter((e) => !filterId || e.category_id === filterId)
    .filter((e) => !dayFilter || e.spent_on === dayFilter);
  const receiptsByExpense = new Map<string, ExpenseReceipt[]>();
  for (const r of receipts) {
    receiptsByExpense.set(r.expense_id, [...(receiptsByExpense.get(r.expense_id) ?? []), r]);
  }
  const spent = counted.reduce((sum, e) => sum + e.amount_ils, 0);
  const { planned, target, hasTarget, gap, overTarget, budgetForProgress } =
    resolveBudgetTotals(totalBudget, categories);
  const spentByCategory = new Map<string, number>();
  for (const e of counted) {
    spentByCategory.set(
      e.category_id,
      (spentByCategory.get(e.category_id) ?? 0) + e.amount_ils
    );
  }

  // Spending done BEFORE departure (vaccinations, visas, gear, flights bought
  // in advance) is real budget but not a daily pace - averaging it into the
  // burn rate once the trip starts would wildly inflate both burn and
  // projection. So it is tracked separately and excluded from the pace math,
  // while still counting toward the totals.
  const preTripSpent = trip?.start_date
    ? counted
        .filter((e) => e.spent_on < trip.start_date!)
        .reduce((sum, e) => sum + e.amount_ils, 0)
    : 0;
  const onTripSpent = spent - preTripSpent;

  // Burn/projection (ROADMAP: projection = spent + daily burn × remaining
  // days). Before the trip starts daily burn is meaningless → projection
  // degrades to "spent so far".
  const today = todayISO();
  let burnPerDay: number | null = null;
  let projection: number | null = null;
  let notStarted = false;
  if (trip?.start_date && trip.end_date) {
    const totalDays = daysBetween(trip.start_date, trip.end_date) + 1;
    if (today < trip.start_date) {
      notStarted = true;
      projection = spent;
    } else {
      const elapsed = Math.min(daysBetween(trip.start_date, today) + 1, totalDays);
      const remaining = Math.max(totalDays - elapsed, 0);
      burnPerDay = onTripSpent / elapsed;
      // pre-trip spending is already sunk: add it once, don't project it
      projection = preTripSpent + onTripSpent + burnPerDay * remaining;
    }
  }

  const pickable = pickableCategories(categories);
  const filtered = filterId ? (categories.find((c) => c.id === filterId) ?? null) : null;
  const categoryLabel = (id: string) =>
    categories.find((c) => c.id === id)?.label_he ?? "";

  const position = tripPosition(trip?.start_date, trip?.end_date, today);
  const v2 = isEnabled("budgetV2");
  // Shared with the home screen's budget block, so the two cannot drift apart
  // again: they once drew the same bar from different numbers.
  const { remaining, usedPct } = resolveBudgetProgress(
    { budgetForProgress },
    spent
  );

  // The pace bar is segmented by category rather than one solid fill: at a
  // glance it says not only how much is gone but what it went on. Fills are
  // ordered largest first, the leader in sun and the rest in descending sea.
  const SEGMENT_TONES = [
    "var(--color-sun)",
    "var(--color-sea)",
    "var(--color-sea-deep)",
    "color-mix(in oklab, var(--color-sea) 55%, white)",
    "color-mix(in oklab, var(--color-sea) 30%, white)",
  ];
  const segments = categories
    .map((cat) => ({
      id: cat.id,
      label: cat.label_he,
      amount: spentByCategory.get(cat.id) ?? 0,
    }))
    .filter((seg) => seg.amount > 0)
    .sort((a, b) => b.amount - a.amount);

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col gap-3 px-[18px] pt-6 pb-8 sm:max-w-2xl lg:max-w-4xl">
      <h1 className="ot-title">{strings.nav.budget}</h1>

      {v2 && (
        <BudgetV2
          categories={categories}
          expenses={counted}
          rawExpenses={expenses}
          days={days}
          bookings={bookings}
          selectedId={filterId}
          onPickCategory={(c) => {
            const next = filterId === c.id ? null : c.id;
            setFilterId(next);
            if (next) requestAnimationFrame(() => listRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
          }}
          pace={{ usedPct: budgetForProgress > 0 ? usedPct : null, projection, preTripSpent, notStarted }}
          totalBudget={totalBudget}
        />
      )}

      {/* Three numbers, three cards - spent, left, per day. The old screen made
          you read a paragraph of a card to find any of them. */}
      {!v2 && (
      <div className="grid grid-cols-3 gap-2.5">
        <div className="rounded-2xl bg-surface px-3 py-2.5 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-[0.09em] text-ink-soft">
            {strings.budget.kpiSpent}
          </p>
          <p className="mt-1 text-lg font-extrabold leading-none text-ink">
            {formatMoney(Math.round(spent), "ILS")}
          </p>
        </div>
        <div className="rounded-2xl bg-surface px-3 py-2.5 shadow-soft">
          <p className="text-xs font-bold uppercase tracking-[0.09em] text-ink-soft">
            {remaining < 0 ? strings.budget.kpiOver : strings.budget.kpiRemaining}
          </p>
          <p
            className={`mt-1 text-lg font-extrabold leading-none ${
              remaining < 0 ? "text-alert" : "text-ink"
            }`}
          >
            {budgetForProgress > 0
              ? formatMoney(Math.abs(Math.round(remaining)), "ILS")
              : "-"}
          </p>
        </div>
        {/* the screen's single sun-filled surface */}
        <div className="rounded-2xl border border-sun/20 bg-sun-tint px-3 py-2.5">
          <p className="text-xs font-bold uppercase tracking-[0.09em] text-sun-deep">
            {strings.budget.kpiPerDay}
          </p>
          <p className="mt-1 text-lg font-extrabold leading-none text-sun-deep">
            {burnPerDay === null
              ? "-"
              : formatMoney(Math.round(burnPerDay), "ILS")}
          </p>
        </div>
      </div>
      )}

      <CashWalletCard
        wallets={wallets}
        localCurrency={localCurrency}
        onEdit={setEditingWallet}
        onUndo={(id) => {
          void (async () => {
            if (!(await askConfirm(strings.budget.cashWalletUndoConfirm))) return;
            try {
              await deleteCashAdjustment(id);
              showToast(strings.budget.cashWalletUndone);
              refreshNow();
            } catch (e) {
              showToast(isConnectivityError(e) ? strings.budget.cashWalletOffline : strings.common.error);
            }
          })();
        }}
      />

      {/* pace: how much is gone, how far through the trip we are, and what it
          projects to */}
      {!v2 && (
      <section className="rounded-card bg-surface px-3.5 py-3 shadow-soft">
        {!v2 && (
        <div className="flex items-baseline justify-between gap-2">
          <p className="text-xs font-bold text-ink">
            {budgetForProgress > 0
              ? strings.budget.paceTitle.replace("{n}", String(usedPct))
              : strings.budget.totalSpent}
          </p>
          {position && (
            <span className="shrink-0 text-xs text-ink-soft">
              {strings.today.dayOf
                .replace("{n}", String(position.day))
                .replace("{total}", String(position.total))}
            </span>
          )}
        </div>
        )}

        {!v2 && (
        <div className="mt-2 flex h-[7px] gap-px overflow-hidden rounded-full bg-line">
          {segments.length === 0 ? null : (
            segments.map((seg, i) => (
              <span
                key={seg.id}
                title={seg.label}
                className="h-full first:rounded-s-full last:rounded-e-full"
                style={{
                  width: `${
                    budgetForProgress > 0
                      ? Math.min((seg.amount / budgetForProgress) * 100, 100)
                      : (seg.amount / Math.max(spent, 1)) * 100
                  }%`,
                  background: SEGMENT_TONES[Math.min(i, SEGMENT_TONES.length - 1)],
                }}
              />
            ))
          )}
        </div>
        )}

        {!v2 && (<>
        <div className="mt-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 text-sm text-ink-soft">
          <span>
            {strings.budget.projection}{" "}
            <span className="font-bold text-ink" dir="ltr">
              {projection === null
                ? "-"
                : formatMoney(Math.round(projection), "ILS")}
            </span>
          </span>
          {preTripSpent > 0 && (
            <span>
              {strings.budget.beforeTrip}{" "}
              <span className="font-bold text-ink" dir="ltr">
                {formatMoney(Math.round(preTripSpent), "ILS")}
              </span>
            </span>
          )}
        </div>
        {notStarted && (
          <p className="mt-1 text-xs text-ink-faint">
            {strings.budget.tripNotStarted}
          </p>
        )}
        </>)}

        {/* The declared target, and how the plan sits against it. Tappable
            whether or not one is set - the first one has to start somewhere. */}
        <button
          type="button"
          onClick={() => setEditingTotal(true)}
          className="mt-2 flex min-h-[44px] w-full items-center justify-between gap-2 rounded-lg border-t border-hairline px-0.5 pt-2.5 text-xs hover:bg-paper-deep"
        >
          <span className="text-ink-soft">
            {hasTarget
              ? `${strings.budget.target}: ₪${Math.round(target!).toLocaleString("he-IL")}`
              : strings.budget.setTarget}
          </span>
          {hasTarget && (
            <span
              className={
                overTarget ? "font-bold text-alert" : "text-ink-soft"
              }
            >
              {overTarget
                ? `${strings.budget.overTarget} ₪${Math.abs(Math.round(gap)).toLocaleString("he-IL")}`
                : `${strings.budget.leftToAllocate} ₪${Math.round(gap).toLocaleString("he-IL")}`}
            </span>
          )}
        </button>
      </section>
      )}

      {/* category rows, ruled rather than carded; tap → edit planned amount */}
      {!v2 && (
      <section className="overflow-hidden rounded-card bg-surface shadow-soft">
        <header className="flex items-center justify-between bg-paper-deep px-3.5 py-2.5">
          <h2 className="text-xs font-bold text-ink">
            {strings.budget.byCategory}
          </h2>
          <button
            type="button"
            onClick={() => setCategoryForm({ category: null })}
            className="min-h-[44px] rounded-full bg-surface px-3 py-1 text-xs font-bold text-sea"
          >
            + {strings.budget.addCategory}
          </button>
        </header>
        {categories.length === 0 ? (
          <p className="px-3.5 py-4 text-sm text-ink-faint">
            {strings.budget.emptyCategories}
          </p>
        ) : (
          <ul>
            {categories.map((cat) => {
              const catSpent = spentByCategory.get(cat.id) ?? 0;
              const over =
                cat.planned_amount > 0 && catSpent > cat.planned_amount;
              const pct =
                cat.planned_amount > 0
                  ? Math.round((catSpent / cat.planned_amount) * 100)
                  : null;
              return (
                <li key={cat.id} className="border-t border-hairline">
                  <button
                    type="button"
                    onClick={() => setCategoryForm({ category: cat })}
                    className="block w-full px-3.5 py-2.5 text-start"
                  >
                    <span className="flex items-baseline justify-between gap-2">
                      <span className="flex min-w-0 items-baseline gap-1.5">
                        <span className="truncate text-sm font-medium text-ink">
                          {cat.label_he}
                        </span>
                        {pct !== null && (
                          <span
                            className={`shrink-0 text-xs font-bold ${
                              over ? "text-sun-deep" : "text-ink-faint"
                            }`}
                            dir="ltr"
                          >
                            {pct}%
                          </span>
                        )}
                      </span>
                      <span
                        className={`shrink-0 text-sm font-bold ${
                          over ? "text-sun-deep" : "text-ink"
                        }`}
                        dir="ltr"
                      >
                        {formatMoney(Math.round(catSpent), "ILS")}
                        <span className="font-medium text-ink-faint">
                          {" / "}
                          {formatMoney(Math.round(cat.planned_amount), "ILS")}
                        </span>
                      </span>
                    </span>
                    {/* Only the category running ahead of plan takes sun;
                        colouring every bar would leave nothing to notice. */}
                    <span className="mt-1.5 block h-[3px] overflow-hidden rounded-full bg-line">
                      <span
                        className={`block h-full rounded-full ${
                          over ? "bg-sun" : "bg-sea"
                        }`}
                        style={{
                          width: `${
                            cat.planned_amount > 0
                              ? Math.min(
                                  (catSpent / cat.planned_amount) * 100,
                                  100
                                )
                              : catSpent > 0
                                ? 100
                                : 0
                          }%`,
                        }}
                      />
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      )}

      <ConverterCard />

      {/* recent expenses */}
      <section ref={listRef} className="scroll-mt-3">
        <header className="flex min-h-[44px] items-end justify-between gap-2 px-4 pb-1.5">
          <h2 className="min-w-0 truncate text-[0.8125rem] font-medium text-muted">
            {filtered || dayFilter
              ? `${[
                  dayFilter &&
                    (dayFilter === today
                      ? strings.budget.todayExpensesTitle
                      : strings.budget.dayExpensesTitle.replace("{date}", formatShortDate(dayFilter))),
                  filtered?.label_he,
                ]
                  .filter(Boolean)
                  .join(" · ")} · ${strings.budget.categoryExpensesCount.replace("{n}", String(listed.length))}`
              : strings.budget.recentExpenses}
          </h2>
          {(filtered || dayFilter) && (
            <button
              type="button"
              onClick={() => {
                setFilterId(null);
                setDayFilter(null);
              }}
              className="min-h-[44px] shrink-0 rounded-full px-1 text-[0.9375rem] font-medium text-green"
            >
              {strings.budget.showAllExpenses}
            </button>
          )}
        </header>
        {listed.length === 0 ? (
          <p className="ot-group px-4 py-4 text-sm text-ink-faint">
            {dayFilter ? strings.budget.dayNoExpenses : filtered ? strings.budget.categoryNoExpenses : strings.budget.emptyExpenses}
          </p>
        ) : (
          <ul className="ot-group">
            {listed.map((expense) => {
              const look = categoryLook(categories.find((c) => c.id === expense.category_id)?.key);
              return (
              <li key={expense.id}>
                <button
                  type="button"
                  onClick={() => setExpenseForm({ expense })}
                  className="ot-row min-h-[60px] items-center"
                >
                  <span className={`ot-tile ${look.tone}`}>
                    <look.Icon strokeWidth={2.1} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[1.0625rem] text-ink">
                      {expense.description || categoryLabel(expense.category_id)}
                    </span>
                    <span className="flex items-center gap-1 text-[0.8125rem] text-ink-soft">
                      {categoryLabel(expense.category_id)} ·{" "}
                      <span dir="ltr">{formatShortDate(expense.spent_on)}</span>
                      {expense.booking_id && (
                        <TicketIcon className="h-3 w-3 shrink-0 text-sea" />
                      )}
                      {receiptsByExpense.has(expense.id) && (
                        <CameraIcon
                          className="h-3 w-3 shrink-0 text-sea"
                          aria-label={strings.budget.receiptHasTag}
                        />
                      )}
                    </span>
                    <CashNote expense={expense} use={cashUses.get(expense.id)} />
                  </span>
                  {/* both sums on the row's end edge, one under the other: a
                      dir="ltr" block flipped "end" to the right inside it, so
                      the ₪ line and the foreign line started at different
                      points on every row */}
                  <span className="shrink-0 text-end tabular-nums">
                    <span className="block text-[1.0625rem] font-semibold text-ink">
                      <bdi>{formatMoney(expense.amount_ils, "ILS")}</bdi>
                    </span>
                    {expense.currency !== "ILS" && (
                      <span className="block text-[0.8125rem] text-ink-soft">
                        <bdi>{formatMoney(expense.amount, expense.currency)}</bdi>
                      </span>
                    )}
                  </span>
                </button>
                {maybeCash.has(expense.id) && !notCash.has(expense.id) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 bg-sun-tint px-3.5 py-2">
                    <span className="min-w-0 flex-1 text-xs font-semibold text-ink">{strings.budget.maybeCashQuestion}</span>
                    <button
                      type="button"
                      disabled={markingCash === expense.id}
                      onClick={() => void markPaidInCash(expense)}
                      className="min-h-[36px] rounded-full bg-sea px-3 text-xs font-bold text-on-sea disabled:opacity-60"
                    >
                      {strings.budget.maybeCashYes}
                    </button>
                    <button
                      type="button"
                      onClick={() => answerNotCash(expense.id)}
                      className="min-h-[36px] rounded-full bg-surface px-3 text-xs font-bold text-ink shadow-soft ot-press"
                    >
                      {strings.budget.maybeCashNo}
                    </button>
                  </div>
                )}
              </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* The action the screen exists for, pinned within thumb reach: as the
          last block it sat below every expense of the trip, off screen after
          the first week (UX pass 06/11/2026). */}
      {/* HIG review 03/12/2026: a solid bar, not glass, so it never stacks
          glass on the floating tab bar, and one prominent button. The quick
          add is a plain text button that says why when it can't run yet. */}
      <div className="ot-dock sticky bottom-0 z-10 -mx-[18px] mt-auto flex items-center gap-2.5 border-t border-line bg-paper px-[18px] pt-2.5 pb-2.5">
        <button
          type="button"
          onClick={() => setExpenseForm({ expense: null })}
          className="ot-press flex-1 rounded-[14px] bg-sea py-3 text-[0.9375rem] font-semibold text-on-sea"
        >
          {strings.budget.addExpense}
        </button>
        <button
          type="button"
          onClick={() =>
            pickable.length === 0 ? showToast(strings.budget.quickLinesNeedsCategory) : setQuickLines(true)
          }
          className="ot-press shrink-0 rounded-[14px] px-3 py-3 text-[0.9375rem] font-semibold text-sea"
        >
          {strings.budget.quickLinesShort}
        </button>
      </div>

      {/* ---------- sheets ---------- */}

      <ExpenseFormSheet
        open={expenseForm !== null}
        expense={expenseForm?.expense ?? null}
        categories={categories}
        wallets={wallets}
        receipts={
          expenseForm?.expense ? (receiptsByExpense.get(expenseForm.expense.id) ?? []) : []
        }
        localCurrency={localCurrency}
        countries={tripCountries(days)}
        onClose={() => setExpenseForm(null)}
        onReceiptsChanged={(message) => {
          refreshNow();
          showToast(message);
        }}
        onDone={(message) => {
          setExpenseForm(null);
          refreshNow();
          showToast(message);
        }}
        onError={(message) => showToast(message)}
      />

      {categoryForm && trip && (
        <CategorySheet
          key={categoryForm.category?.id ?? "new"}
          tripId={trip.id}
          category={categoryForm.category}
          onClose={() => setCategoryForm(null)}
          onDone={() => {
            setCategoryForm(null);
            refreshNow();
          }}
          onError={(message) => showToast(message ?? strings.common.error)}
        />
      )}

      {editingWallet && (
        <CashWalletSheet
          wallet={editingWallet}
          onClose={() => setEditingWallet(null)}
          onDone={() => {
            setEditingWallet(null);
            showToast(strings.budget.cashWalletSaved);
            refreshNow();
          }}
          onError={showToast}
        />
      )}

      {editingTotal && trip && (
        <TotalBudgetSheet
          trip={trip}
          totalBudget={totalBudget}
          planned={planned}
          onClose={() => setEditingTotal(false)}
          onDone={() => {
            setEditingTotal(false);
            refreshNow();
          }}
          onError={() => showToast(strings.common.error)}
        />
      )}

      {quickLines && pickable.length > 0 && (
        <QuickLinesSheet
          categories={pickable}
          defaultCategoryId={
            // default to trip-prep for the pre-departure case (vaccinations,
            // visas…), else the first category
            (pickable.find((c) => c.key === "prep") ?? pickable[0]).id
          }
          onClose={() => setQuickLines(false)}
          onDone={(message) => {
            setQuickLines(false);
            refreshNow();
            showToast(message);
          }}
          onError={showToast}
        />
      )}

      <Toast message={toast} />
    </div>
  );
}
