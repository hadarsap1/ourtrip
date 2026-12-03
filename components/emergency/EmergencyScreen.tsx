"use client";

import { Banner } from "@/components/ui/Banner";
import { useCallback, useEffect, useRef, useState } from "react";
import { Toast } from "@/components/Toast";
import { getActiveTrip } from "@/lib/data/trip";
import {
  autofillEmergency,
  countryName,
  getCurrentOrNextCountryCode,
  getTodayCountryCode,
  listCountryOptions,
  listEmergencyPages,
  pickEmergencyCountry,
  type EmergencyContent,
  type EmergencyPage,
} from "@/lib/data/emergency";
import { useMember } from "@/lib/useMember";
import { CheckIcon, EditIcon, SparkleIcon } from "@/components/icons";
import { strings } from "@/lib/strings";
import { aiLimitMessage } from "@/lib/aiLimit";
import { readEmergencySnapshots, readTodaySnapshot } from "@/lib/offline/caches";
import { ScreenSkeleton } from "@/components/ui/Skeleton";
import { isEnabled } from "@/lib/flags";
import type { Trip } from "@/lib/types";
import { EmergencyEditSheet } from "./EmergencyEditSheet";

function TelRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  return (
    <a
      href={`tel:${value.replace(/[^\d+*#]/g, "")}`}
      className="flex items-center justify-between rounded-xl bg-surface px-3 py-3 shadow-sm"
    >
      <span className="text-sm font-medium text-ink">{label}</span>
      <span className="inline-block text-lg font-bold text-alert tabular-nums [unicode-bidi:isolate]" dir="ltr">
        {value}
      </span>
    </a>
  );
}

// An embassy or hotel address, a policy number: often Latin or local script.
// Given its own direction and isolated, so "12 Nguyen Hue, D1" or "POL-4471/2"
// is not reordered by the Hebrew around it - this page is shown to a taxi
// driver or a hospital clerk. Either way it sits at the row's left edge.
const HEBREW = /[\u0590-\u05FF]/;

function InfoRow({ label, value }: { label: string; value?: string }) {
  if (!value) return null;
  const rtl = HEBREW.test(value);
  return (
    <div className="flex items-baseline justify-between gap-3 px-3 py-2">
      <span className="shrink-0 text-sm text-ink-soft">{label}</span>
      <span
        dir={rtl ? "rtl" : "ltr"}
        className={`${rtl ? "text-end" : "text-start"} text-sm font-medium text-ink [unicode-bidi:isolate]`}
      >
        {value}
      </span>
    </div>
  );
}

export function EmergencyScreen() {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [pages, setPages] = useState<EmergencyPage[]>([]);
  const [countryOptions, setCountryOptions] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [offlineReady, setOfflineReady] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ countryCode: string | null } | null>(null);
  const [autofilling, setAutofilling] = useState(false);
  const { member } = useMember();
  const isOwner = !member || member.role === "owner";

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chipsRef = useRef<HTMLDivElement | null>(null);

  // The chip row scrolls sideways; keep the chosen country in view, or the
  // numbers below are for a country the screen does not visibly name.
  useEffect(() => {
    chipsRef.current
      ?.querySelector<HTMLElement>('[aria-pressed="true"]')
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [selected, loading]);
  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const refresh = useCallback(async (tripId: string) => {
    const [{ pages: nextPages, fromCache: cached }, options] = await Promise.all([
      listEmergencyPages(tripId),
      listCountryOptions(tripId),
    ]);
    setPages(nextPages);
    setFromCache(cached);
    setCountryOptions(options);
    return nextPages;
  }, []);

  const runAutofill = useCallback(
    async (code: string) => {
      if (!trip || autofilling) return;
      setAutofilling(true);
      try {
        await autofillEmergency(code);
        await refresh(trip.id);
        showToast(strings.emergency.autofilled);
      } catch (e) {
        showToast(aiLimitMessage(e instanceof Error ? e.message : null) ?? strings.common.error);
      } finally {
        setAutofilling(false);
      }
    },
    [trip, autofilling, refresh, showToast]
  );

  useEffect(() => {
    let cancelled = false;
    let fresh = false;
    // Cache-first (Lie-Fi): the device copy of every country draws at once,
    // before the trip and the pages come back from a weak line. The network
    // answer replaces it; if that fails, refresh shows the same copy with the
    // "device copy" banner.
    void (async () => {
      const snaps = await readEmergencySnapshots().catch(() => []);
      if (cancelled || fresh || snaps.length === 0) return;
      setPages(
        snaps.map((x) => ({
          countryCode: x.countryCode,
          content: x.content as EmergencyContent,
          updatedAt: x.updatedAt,
        }))
      );
      setOfflineReady(new Set(snaps.map((x) => x.countryCode)));
      const todaySnap = await readTodaySnapshot().catch(() => null);
      if (cancelled || fresh) return;
      setSelected(
        (current) =>
          current ??
          pickEmergencyCountry(
            snaps.map((x) => x.countryCode),
            todaySnap?.day?.country_code ?? null,
            null
          )
      );
      setLoading(false);
    })();
    void (async () => {
      const activeTrip = await getActiveTrip();
      // offline-critical: even without a trip row (offline start), cached
      // pages must render - listEmergencyPages falls back to IndexedDB.
      if (!cancelled) setTrip(activeTrip);
      const tripId = activeTrip?.id ?? "";
      try {
        const nextPages = await refresh(tripId);
        fresh = true;
        if (cancelled) return;
        const snaps = await readEmergencySnapshots().catch(() => []);
        if (!cancelled) setOfflineReady(new Set(snaps.map((x) => x.countryCode)));
        const todayCountry = await getTodayCountryCode(tripId);
        const nextCountry = isEnabled("emergencyAutoCountry") ? await getCurrentOrNextCountryCode(tripId) : null;
        if (cancelled) return;
        setSelected(
          (current) =>
            current ??
            pickEmergencyCountry(
              nextPages.map((p) => p.countryCode),
              todayCountry,
              nextCountry
            )
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  if (loading) {
    return <ScreenSkeleton variant="list" />;
  }

  // Route order, not alphabetical: sorted by ISO code the chips read Georgia,
  // Japan, Cambodia... and the country you are in could sit off-screen.
  const allCountries = [
    ...new Set([
      ...countryOptions,
      ...pages.map((p) => p.countryCode),
      // Offline the route's countries are unknown; today's country is still
      // selected, so it keeps its chip (QA 28/11/2026).
      ...(selected ? [selected] : []),
    ]),
  ];
  const page = selected
    ? (pages.find((p) => p.countryCode === selected) ?? null)
    : null;
  const content: EmergencyContent = page?.content ?? {};

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pt-4 pb-8">
      <div className="flex items-center justify-between">
        <h1 data-plain className="text-2xl font-bold text-alert">
          <span className="rounded-md border-[1.4px] border-current/40 px-[5px] py-0.5 text-xs font-extrabold tracking-[0.06em]">
            {strings.emergency.sos}
          </span>{" "}
          {strings.emergency.title}
        </h1>
        {isOwner && trip && (
          <button
            type="button"
            onClick={() => setEditing({ countryCode: selected })}
            className="rounded-xl border border-line px-3 py-1.5 text-sm font-semibold text-ink-soft"
          >
            <EditIcon className="inline-block h-4 w-4 align-text-bottom" /> {strings.emergency.editTitle}
          </button>
        )}
      </div>

      {fromCache && (
        <Banner tone="warning">{strings.offline.fromCache}</Banner>
      )}

      {/* Offline readiness (1.6): every page is saved on the device whenever it
          loads online, so say so - this is the screen you open with no signal. */}
      {selected && offlineReady.has(selected) && (
        <p className="flex items-center justify-center gap-1.5 self-start rounded-full bg-success-soft px-3 py-1 text-xs font-bold text-success">
          <CheckIcon className="h-3.5 w-3.5" />
          {strings.emergency.offlineReady}
        </p>
      )}

      {allCountries.length === 0 ? (
        // The text says "or create a new page", so the button is here too: the
        // chip that opens the editor lives in the row below, which an empty
        // trip never renders (HIG review 03/12/2026).
        <div className="space-y-4 rounded-card bg-surface p-8 text-center shadow-card">
          <p className="text-sm text-ink-soft">{strings.emergency.noCountries}</p>
          {isOwner && trip && (
            <button
              type="button"
              onClick={() => setEditing({ countryCode: null })}
              className="ot-press rounded-[14px] bg-sea px-5 py-3 text-[0.9375rem] font-semibold text-on-sea"
            >
              {strings.emergency.addCountry}
            </button>
          )}
        </div>
      ) : (
        <div ref={chipsRef} className="flex gap-1.5 overflow-x-auto pb-1">
          {allCountries.map((code) => (
            <button
              key={code}
              type="button"
              aria-pressed={selected === code}
              onClick={() => setSelected(code)}
              className={`min-h-[44px] shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${
                selected === code
                  ? "bg-alert text-on-alert"
                  : "bg-surface text-ink-soft shadow-sm"
              }`}
            >
              {countryName(code)}
            </button>
          ))}
          {isOwner && trip && (
            <button
              type="button"
              onClick={() => setEditing({ countryCode: null })}
              className="min-h-[44px] shrink-0 rounded-full border border-dashed border-line px-3 py-1.5 text-sm font-semibold text-ink-soft"
            >
              + {strings.emergency.addCountry}
            </button>
          )}
        </div>
      )}

      {selected && (
        <>
          {!page || Object.keys(content).length === 0 ? (
            <div className="space-y-3 rounded-card bg-surface p-6 text-center shadow-card">
              <p className="text-sm text-ink-soft">{strings.emergency.emptyPage}</p>
              {isOwner && trip && (
                <>
                  <button
                    type="button"
                    onClick={() => void runAutofill(selected)}
                    disabled={autofilling}
                    className="w-full rounded-2xl bg-sea py-3 font-semibold text-on-sea shadow-sm disabled:opacity-50"
                  >
                    <SparkleIcon className="inline-block h-4 w-4 align-text-bottom" />{" "}
                    {autofilling ? strings.emergency.autofilling : strings.emergency.autofill}
                  </button>
                  <p className="text-xs text-ink-soft">{strings.emergency.autofillHint}</p>
                </>
              )}
            </div>
          ) : (
            <div className="space-y-4">
              {(content.police || content.ambulance || content.fire) && (
                <section className="rounded-2xl bg-alert-tint p-3">
                  <h2 className="mb-2 px-1 text-sm font-bold text-alert">
                    {strings.emergency.numbers}
                    {selected && ` - ${countryName(selected)}`}
                  </h2>
                  <div className="space-y-2">
                    <TelRow label={strings.emergency.police} value={content.police} />
                    <TelRow label={strings.emergency.ambulance} value={content.ambulance} />
                    <TelRow label={strings.emergency.fire} value={content.fire} />
                  </div>
                </section>
              )}

              {(content.embassy_phone || content.embassy_address) && (
                <section className="rounded-2xl border border-line bg-surface shadow-sm">
                  <h2 className="border-b border-line px-3 py-2 text-sm font-bold text-ink">
                    {strings.emergency.embassy}
                  </h2>
                  {content.embassy_phone && (
                    <div className="p-2">
                      <TelRow label={strings.emergency.phone} value={content.embassy_phone} />
                    </div>
                  )}
                  <InfoRow label={strings.emergency.address} value={content.embassy_address} />
                </section>
              )}

              {(content.insurance_company || content.insurance_policy || content.insurance_phone) && (
                <section className="rounded-2xl border border-line bg-surface shadow-sm">
                  <h2 className="border-b border-line px-3 py-2 text-sm font-bold text-ink">
                    {strings.emergency.insurance}
                  </h2>
                  {content.insurance_phone && (
                    <div className="p-2">
                      <TelRow label={strings.emergency.insurancePhone} value={content.insurance_phone} />
                    </div>
                  )}
                  <InfoRow label={strings.emergency.insuranceCompany} value={content.insurance_company} />
                  <InfoRow label={strings.emergency.insurancePolicy} value={content.insurance_policy} />
                </section>
              )}

              {(content.hotel_name || content.hotel_address || content.hotel_phone) && (
                <section className="rounded-2xl border border-line bg-surface shadow-sm">
                  <h2 className="border-b border-line px-3 py-2 text-sm font-bold text-ink">
                    {strings.emergency.hotel}
                  </h2>
                  {content.hotel_phone && (
                    <div className="p-2">
                      <TelRow label={strings.emergency.phone} value={content.hotel_phone} />
                    </div>
                  )}
                  <InfoRow label={strings.emergency.hotelName} value={content.hotel_name} />
                  <InfoRow label={strings.emergency.address} value={content.hotel_address} />
                </section>
              )}

              {content.medical_notes && (
                <section className="rounded-2xl border border-line bg-surface p-3 shadow-sm">
                  <h2 className="mb-1 text-sm font-bold text-ink">
                    {strings.emergency.medical}
                  </h2>
                  <p className="whitespace-pre-wrap text-sm text-ink">
                    {content.medical_notes}
                  </p>
                </section>
              )}

              {/* auto-filled data can be imperfect - nudge to verify the embassy
                  and numbers against the official source */}
              {(content.police ||
                content.ambulance ||
                content.fire ||
                content.embassy_phone ||
                content.embassy_address) && (
                <div className="rounded-xl bg-sun-tint px-3 py-2.5 text-xs text-sun-deep">
                  <span className="font-semibold">{strings.emergency.verifyTitle}: </span>
                  {strings.emergency.verifyBody}{" "}
                  <a
                    href="https://embassies.gov.il"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-1 flex min-h-[44px] items-center font-semibold underline"
                  >
                    {strings.emergency.verifyLink}
                  </a>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {trip && (
        <EmergencyEditSheet
          open={editing !== null}
          tripId={trip.id}
          countryCode={editing?.countryCode ?? null}
          existing={
            editing?.countryCode
              ? (pages.find((p) => p.countryCode === editing.countryCode)?.content ?? {})
              : {}
          }
          onClose={() => setEditing(null)}
          onSaved={(code) => {
            setEditing(null);
            setSelected(code);
            void refresh(trip.id)
              .then(() => showToast(strings.emergency.saved))
              .catch(() => showToast(strings.common.error));
          }}
          onDeleted={(code) => {
            setEditing(null);
            setSelected((cur) => (cur === code ? null : cur));
            void refresh(trip.id)
              .then((next) => {
                setSelected((cur) => cur ?? next[0]?.countryCode ?? null);
                showToast(strings.emergency.deleted);
              })
              .catch(() => showToast(strings.common.error));
          }}
          onError={() => showToast(strings.common.error)}
        />
      )}

      <Toast message={toast} />
    </div>
  );
}
