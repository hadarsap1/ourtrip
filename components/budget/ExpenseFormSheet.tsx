"use client";

import { useEffect, useRef, useState } from "react";
import { Sheet } from "@/components/Sheet";
import { CURRENCIES } from "@/lib/currencies";
import {
  createExpenseOrQueue,
  deleteExpense,
  ensureCashCategory,
  getRateToIls,
  updateExpense,
} from "@/lib/data/expenses";
import { formatMoney, todayISO } from "@/lib/format";
import { CASH_CATEGORY_KEY, pickableCategories, type CashWallet } from "@/lib/budget";
import { addReceiptOrQueue } from "@/lib/data/receipts";
import { ReceiptsField, type PendingReceipt } from "./ReceiptsField";
import { askConfirm } from "@/components/ConfirmSheet";
import { strings } from "@/lib/strings";
import { useDiscardGuard } from "@/lib/useDiscardGuard";
import { findCountry, flagEmoji } from "@/lib/countries";
import type { BudgetCategory, Expense, ExpenseReceipt } from "@/lib/types";

const LAST_CURRENCY_KEY = "ourtrip-last-currency";

const labelClass = "mb-1 block text-sm font-medium text-ink-soft";
const inputClass =
  "w-full rounded-xl border border-line px-3 py-2.5 text-base focus:border-sea focus:outline-none";

export function ExpenseFormSheet({
  open,
  expense,
  categories,
  wallets = [],
  receipts = [],
  localCurrency,
  countries = [],
  onClose,
  onDone,
  onError,
  onReceiptsChanged,
}: {
  open: boolean;
  expense: Expense | null;
  categories: BudgetCategory[];
  /** The cash wallets, one per currency withdrawn (00089). */
  wallets?: CashWallet[];
  /** Receipt photos of this expense (00083). */
  receipts?: ExpenseReceipt[];
  /** Currency of the country we're in today, when we know it. */
  localCurrency?: string | null;
  /** The trip's countries, for the manual country choice (00088). */
  countries?: string[];
  onClose: () => void;
  onDone: (message: string) => void;
  onError: (message: string) => void;
  /** A receipt was added to or removed from a saved expense; the form stays open. */
  onReceiptsChanged?: (message: string) => void;
}) {
  if (!open) return null;
  // key remounts the form per expense, so state initializes from props cleanly
  return (
    <ExpenseForm
      key={expense?.id ?? "new"}
      expense={expense}
      categories={categories}
      wallets={wallets}
      receipts={receipts}
      localCurrency={localCurrency ?? null}
      countries={countries}
      onClose={onClose}
      onDone={onDone}
      onError={onError}
      onReceiptsChanged={onReceiptsChanged ?? onError}
    />
  );
}

type Payment = "regular" | "withdrawal" | "cash";

function ExpenseForm({
  expense,
  categories,
  wallets,
  receipts,
  localCurrency,
  countries,
  onClose,
  onDone,
  onError,
  onReceiptsChanged,
}: {
  expense: Expense | null;
  categories: BudgetCategory[];
  wallets: CashWallet[];
  receipts: ExpenseReceipt[];
  onReceiptsChanged: (message: string) => void;
  localCurrency: string | null;
  countries: string[];
  onClose: () => void;
  onDone: (message: string) => void;
  onError: (message: string) => void;
}) {
  const isNew = expense === null;
  const [amount, setAmount] = useState(
    expense ? String(expense.amount) : ""
  );
  // You spend euros in Lisbon. Making ILS the entry currency taxes every
  // single entry with a correction, so today's local currency leads, then the
  // last one used, then the shekel.
  const [currency, setCurrency] = useState<string>(() => {
    if (expense) return expense.currency;
    if (localCurrency) return localCurrency;
    try {
      return localStorage.getItem(LAST_CURRENCY_KEY) ?? "ILS";
    } catch {
      return "ILS";
    }
  });
  const [categoryId, setCategoryId] = useState(expense?.category_id ?? "");
  const [description, setDescription] = useState(expense?.description ?? "");
  const [spentOn, setSpentOn] = useState(expense?.spent_on ?? todayISO());
  // "" = automatic: a linked booking's dates, otherwise the day it was paid (#59)
  const [countryCode, setCountryCode] = useState(expense?.country_code ?? "");
  const countryOptions =
    countryCode && !countries.includes(countryCode) ? [...countries, countryCode] : countries;
  const [saving, setSaving] = useState(false);
  // photos taken on a new expense, saved with it
  const [pendingReceipts, setPendingReceipts] = useState<PendingReceipt[]>([]);
  const pendingRef = useRef(pendingReceipts);
  useEffect(() => {
    pendingRef.current = pendingReceipts;
  }, [pendingReceipts]);
  // the preview URLs hold the photos in memory until revoked
  useEffect(
    () => () => {
      for (const p of pendingRef.current) URL.revokeObjectURL(p.url);
    },
    []
  );
  const [payment, setPayment] = useState<Payment>(() =>
    expense?.is_cash_withdrawal ? "withdrawal" : expense?.paid_in_cash ? "cash" : "regular"
  );
  // a close with unsaved changes asks first (lib/useDiscardGuard.ts)
  const close = useDiscardGuard(
    JSON.stringify([amount, currency, categoryId, description, spentOn, countryCode, payment, pendingReceipts.length]),
    onClose
  );
  const isWithdrawal = payment === "withdrawal";
  const paidInCash = payment === "cash";
  // What is left in the wallet of this currency for this expense: an expense
  // already paid in cash in it does not use up its own room. null = no
  // withdrawal in this currency at all.
  const wallet = wallets.find((w) => w.currency === currency);
  const walletLeft = wallet
    ? wallet.withdrawn -
      wallet.spent +
      (expense?.paid_in_cash && expense.currency === currency ? expense.amount : 0)
    : null;

  function rememberCurrency(c: string) {
    try {
      localStorage.setItem(LAST_CURRENCY_KEY, c);
    } catch {
      // private mode etc. - non-essential
    }
  }

  async function save(pickedId: string) {
    const value = Number(amount);
    if (!Number.isFinite(value) || value <= 0 || saving) return;
    if (!isWithdrawal && !pickedId) return;
    setSaving(true);
    try {
      // A withdrawal always goes under "מזומן" (00097), whatever was tapped.
      const catId = isWithdrawal ? await ensureCashCategory(categories[0].trip_id) : pickedId;
      if (isNew) {
        // the id is chosen here so receipts can point at the expense even
        // when both wait in the offline queue
        const id = crypto.randomUUID();
        const result = await createExpenseOrQueue({
          id,
          categoryId: catId,
          amount: value,
          currency,
          description,
          spentOn,
          isCashWithdrawal: isWithdrawal,
          paidInCash,
          countryCode: countryCode || null,
        });
        rememberCurrency(currency);
        let receiptsQueued = result === "queued" && pendingReceipts.length > 0;
        let receiptFailed = false;
        for (const p of pendingReceipts) {
          try {
            const r = await addReceiptOrQueue({
              expenseId: id,
              blob: p.blob,
              mime: p.mime,
              // a queued expense does not exist yet: its receipts wait behind it
              forceQueue: result === "queued",
            });
            if (r === "queued") receiptsQueued = true;
          } catch {
            receiptFailed = true;
          }
        }
        onDone(
          receiptFailed
            ? strings.budget.receiptFailed
            : receiptsQueued
              ? strings.budget.receiptsQueued
              : result === "queued"
                ? strings.budget.expenseQueued
                : strings.budget.expenseSaved
        );
        return;
      }
      await updateExpense(expense.id, {
        category_id: catId,
        amount: value,
        currency,
        description: description.trim() || null,
        spent_on: spentOn,
        is_cash_withdrawal: isWithdrawal,
        paid_in_cash: paidInCash,
        country_code: countryCode || null,
      });
      rememberCurrency(currency);
      onDone(strings.budget.expenseSaved);
    } catch (e) {
      onError(
        e instanceof Error && e.message === "fx"
          ? strings.budget.fxError
          : strings.common.error
      );
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (isNew || saving) return;
    if (!(await askConfirm(strings.budget.deleteExpenseConfirm))) return;
    setSaving(true);
    deleteExpense(expense.id)
      .then(() => onDone(strings.budget.expenseSaved))
      .catch(() => {
        onError(strings.common.error);
        setSaving(false);
      });
  }

  const amountValid = Number.isFinite(Number(amount)) && Number(amount) > 0;

  // Live shekel equivalent under the amount. The rate is memoised per
  // currency+day in getRateToIls, so switching chips costs nothing after the
  // first look-up, and a null rate (offline, unknown currency) just hides the
  // line rather than blocking the entry.
  const [rateInfo, setRateInfo] = useState<{
    currency: string;
    rate: number | null;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getRateToIls(currency, spentOn)
      .then((rate) => {
        if (!cancelled) setRateInfo({ currency, rate });
      })
      .catch(() => {
        if (!cancelled) setRateInfo({ currency, rate: null });
      });
    return () => {
      cancelled = true;
    };
  }, [currency, spentOn]);

  // The local currency first, so the chip you want is under your thumb rather
  // than scrolled off the end of the row.
  const currencyOrder = localCurrency
    ? [localCurrency, ...CURRENCIES.filter((c) => c !== localCurrency)]
    : [...CURRENCIES];

  const rate = rateInfo?.currency === currency ? rateInfo.rate : null;
  const inIls =
    rate !== null && amountValid ? Number(amount) * rate : null;
  const leftLabel = formatMoney(Math.max(0, walletLeft ?? 0), currency);
  const overCash =
    paidInCash && walletLeft !== null && amountValid && Number(amount) > walletLeft + 0.005;

  return (
    <Sheet
      open
      onClose={close}
      title={isNew ? strings.budget.addExpense : strings.budget.editExpense}
    >
      <div className="space-y-4">
        {/* 1. amount - the sheet's one focused element, so the eye lands where
            typing starts. Numeric keypad, pre-focused. */}
        <div className="rounded-card border-[1.5px] border-sea bg-surface px-4 py-3.5">
          <label htmlFor="exp-amount" className="sr-only">
            {strings.budget.amount}
          </label>
          <div className="flex items-center gap-3">
            <input
              id="exp-amount"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              autoFocus
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0"
              className="min-w-0 flex-1 bg-transparent text-[2.5rem] font-extrabold leading-none text-ink placeholder:text-ink-faint focus:outline-none"
              dir="ltr"
            />
            <span className="shrink-0 rounded-xl bg-paper-deep px-2 py-1.5 text-xs font-extrabold text-sea-deep">
              {currency}
            </span>
          </div>
          {inIls !== null && currency !== "ILS" && (
            <p className="mt-2 text-xs text-ink-soft">
              <span dir="ltr">
                {strings.budget.approxIls.replace(
                  "{ils}",
                  formatMoney(Math.round(inIls), "ILS")
                )}
              </span>
              {rate !== null && (
                <>
                  {" · "}
                  {strings.budget.rateToday.replace("{rate}", rate.toFixed(2))}
                </>
              )}
            </p>
          )}
        </div>

        {/* 2. currency - today's local currency leads the row and is
            preselected; the rest follow in trip-relevance order. */}
        <div>
          <span className={labelClass}>{strings.budget.currency}</span>
          <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1" dir="ltr">
            {currencyOrder.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCurrency(c)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-bold ${
                  currency === c
                    ? "bg-green text-on-green"
                    : "bg-surface text-ink shadow-soft"
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          {isNew && localCurrency && (
            <p className="mt-1 text-xs text-ink-soft">
              {strings.budget.localCurrencyHint}
            </p>
          )}
        </div>

        {/* cash: a withdrawal, or a purchase paid from one (00082). Before
            the category, since on a new expense the category tap saves. */}
        <div>
          <label htmlFor="exp-payment" className={labelClass}>
            {strings.budget.payment}
          </label>
          <select
            id="exp-payment"
            value={payment}
            onChange={(e) => {
              const next = e.target.value as Payment;
              setPayment(next);
              // the "מזומן" category belongs to withdrawals only: leaving
              // "withdrawal" clears it so a real category gets picked
              if (next !== "withdrawal" && categories.find((c) => c.id === categoryId)?.key === CASH_CATEGORY_KEY) {
                setCategoryId("");
              }
            }}
            className={`${inputClass} bg-surface`}
          >
            <option value="regular">{strings.budget.paymentRegular}</option>
            <option value="cash">{strings.budget.paymentCash}</option>
            <option value="withdrawal">{strings.budget.paymentWithdrawal}</option>
          </select>
          {payment === "regular" && walletLeft !== null && currency !== "ILS" && !expense?.booking_id && (
            <p className="mt-1 text-xs text-sun-deep">{strings.budget.maybeCashFormHint.replace("{currency}", currency)}</p>
          )}
          {payment !== "regular" && (
            <p className={`mt-1 text-xs ${overCash ? "text-sun-deep" : "text-ink-soft"}`}>
              {isWithdrawal
                ? strings.budget.paymentWithdrawalHint
                : walletLeft === null
                  ? strings.budget.paymentCashNoWallet.replace("{currency}", currency)
                  : overCash
                    ? strings.budget.paymentCashOver.replace("{left}", leftLabel)
                    : strings.budget.paymentCashHint.replace("{left}", leftLabel)}
            </p>
          )}
        </div>

        {/* country (00088, #59) - before the category, which saves a new expense */}
        {countryOptions.length > 0 && (
          <div>
            <label htmlFor="exp-country" className={labelClass}>
              {strings.budget.country}
            </label>
            <select
              id="exp-country"
              value={countryCode}
              onChange={(e) => setCountryCode(e.target.value)}
              className={`${inputClass} bg-surface`}
            >
              <option value="">{strings.budget.countryAuto}</option>
              {countryOptions.map((c) => (
                <option key={c} value={c}>
                  {flagEmoji(c)} {findCountry(c)?.he ?? c}
                </option>
              ))}
            </select>
            {countryCode && <p className="mt-1 text-xs text-ink-soft">{strings.budget.countryManualHint}</p>}
          </div>
        )}

        {/* receipts - before the category, which saves a new expense */}
        <ReceiptsField
          expenseId={expense?.id ?? null}
          receipts={receipts}
          pending={pendingReceipts}
          onPendingChange={setPendingReceipts}
          onChanged={onReceiptsChanged}
          onMessage={onError}
        />

        {/* 3. category - on a new expense, tapping saves immediately. A
            withdrawal has no choice to make: it goes under "מזומן" (00097). */}
        {isWithdrawal ? (
          <div className="space-y-3">
            <p className="rounded-xl bg-paper-deep px-3 py-2.5 text-sm text-ink">
              {strings.budget.withdrawalCategoryNote}
            </p>
            {isNew && (
              <button
                type="button"
                disabled={saving || !amountValid}
                onClick={() => void save("")}
                className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea hover:bg-sea-deep disabled:opacity-60"
              >
                {strings.common.save}
              </button>
            )}
          </div>
        ) : (
        <div>
          <span className={labelClass}>
            {strings.budget.category}
            {isNew && (
              <span className="ms-1 text-xs font-normal text-ink-soft">
                · {strings.budget.categoryTapHint}
              </span>
            )}
          </span>
          <div className="grid grid-cols-3 gap-1.5">
            {pickableCategories(categories).map((cat) => (
              <button
                key={cat.id}
                type="button"
                disabled={saving || (isNew && !amountValid)}
                onClick={() => {
                  setCategoryId(cat.id);
                  if (isNew) void save(cat.id);
                }}
                className={`rounded-xl px-2 py-2.5 text-sm font-bold disabled:opacity-40 ${
                  categoryId === cat.id
                    ? "bg-green text-on-green"
                    : "bg-surface text-ink shadow-soft"
                }`}
              >
                {cat.label_he}
              </button>
            ))}
          </div>
        </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="exp-desc" className={labelClass}>
              {strings.budget.description}
            </label>
            <input
              id="exp-desc"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="exp-date" className={labelClass}>
              {strings.budget.date}
            </label>
            <input
              id="exp-date"
              type="date"
              value={spentOn}
              onChange={(e) => setSpentOn(e.target.value)}
              className={inputClass}
              dir="ltr"
            />
          </div>
        </div>

        {!isNew && (
          <div className="flex gap-2 pt-1">
            <button
              type="button"
              disabled={saving || !amountValid || (!categoryId && !isWithdrawal)}
              onClick={() => void save(categoryId)}
              className="flex-1 rounded-xl bg-sea py-3 font-semibold text-on-sea hover:bg-sea-deep disabled:opacity-60"
            >
              {strings.common.save}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={saving}
              className="rounded-xl border border-alert/25 px-4 py-3 font-semibold text-alert hover:bg-alert-tint disabled:opacity-60"
            >
              {strings.common.delete}
            </button>
          </div>
        )}
      </div>
    </Sheet>
  );
}
