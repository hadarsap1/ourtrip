"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { getActiveTrip } from "@/lib/data/trip";
import { listDays } from "@/lib/data/itinerary";
import { listParents, listSteps, type Parent } from "@/lib/data/steps";
import { findCountry, flagEmoji } from "@/lib/countries";
import { countryHex } from "@/lib/mapV2";
import { isEnabled } from "@/lib/flags";
import { queryKeys, readQuery } from "@/lib/offline/queryCache";
import { passportStamps, stampTilt, tripStats } from "@/lib/tripStats";
import { dailyAverage, dailyAverageByCountry, familyKm, stepsToKm, totalBetween, type StepRow } from "@/lib/stepsView";
import { formatShortDate, todayISO } from "@/lib/format";
import { useMember } from "@/lib/useMember";
import { ScreenSkeleton } from "@/components/ui/Skeleton";
import { strings } from "@/lib/strings";
import type { ItineraryDay, Trip } from "@/lib/types";

const t = strings.stats;
const noop = () => () => {};
const fmt = (n: number) => n.toLocaleString("he-IL", { maximumFractionDigits: 1 });

/**
 * Stats & stamps (2.6): the trip in numbers (countries, days, km on foot from
 * the parents' steps, nights per country, steps) and a passport page with one
 * stamp per country - earned on arrival - for the kids. Reads what each role
 * may already read: itinerary days (kids too); steps and km only for owners
 * (daily_steps RLS, 00042), so kids and guests never get the km tile.
 */
export function StatsScreen() {
  const on = useSyncExternalStore(noop, () => isEnabled("statsStamps"), () => false);
  const steps = useSyncExternalStore(noop, () => isEnabled("stepsCounter"), () => false);
  const { member } = useMember();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [days, setDays] = useState<ItineraryDay[] | null>(null);
  const [stepData, setStepData] = useState<{ parents: Parent[]; rows: StepRow[] } | null>(null);
  const owner = member?.role === "owner";

  useEffect(() => {
    let alive = true;
    void (async () => {
      const tr = await getActiveTrip();
      if (!alive || !tr) return setDays([]);
      setTrip(tr);
      const hit = await readQuery<{ days: ItineraryDay[] }>(queryKeys.itinerary(tr.id));
      if (alive && hit) setDays(hit.data.days);
      try {
        const d = await listDays(tr.id);
        if (!alive) return;
        setDays(d);
      } catch {
        if (alive && !hit) setDays([]);
      }
    })();
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!trip || !owner || !steps || !trip.start_date) return;
    let alive = true;
    void listParents(trip.id)
      .then(async (parents) => {
        const rows = await listSteps(parents.map((p) => p.id), trip.start_date!, todayISO());
        if (alive) setStepData({ parents, rows });
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [trip, owner, steps]);

  if (!on) return null;
  if (days === null) return <ScreenSkeleton variant="cards" />;

  const today = todayISO();
  const s = tripStats(days, today);
  const showSteps = !!(stepData && trip?.start_date);
  const km = showSteps ? familyKm(stepData!.rows, stepData!.parents.map((p) => p.id), trip!.start_date!, today) : null;
  const tiles = [
    { label: t.countries, value: fmt(s.countriesVisited), sub: t.ofTotal.replace("{n}", fmt(s.countriesTotal)) },
    { label: t.days, value: fmt(s.daysDone), sub: t.ofTotal.replace("{n}", fmt(s.daysTotal)) },
    ...(showSteps ? [{ label: t.km, value: km === null ? "-" : fmt(km), sub: km === null ? t.kmNone : t.kmSub }] : []),
  ];
  const byCountry = showSteps ? dailyAverageByCountry(stepData!.rows, stepData!.parents.map((p) => p.id), days.filter((d) => d.date <= today)) : [];
  const stamps = passportStamps(days, today);
  const name = (code: string) => findCountry(code)?.he ?? code;

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pt-6 pb-8 sm:max-w-2xl">
      <h1 className="ot-title">{t.title}</h1>
      {days.length === 0 ? (
        <p className="rounded-card bg-surface p-8 text-center text-sm text-ink-soft shadow-card">{t.empty}</p>
      ) : (
        <>
          <div className={`grid gap-2.5 ${tiles.length === 3 ? "grid-cols-3" : "grid-cols-2"}`}>
            {tiles.map((k) => (
              <div key={k.label} className="rounded-2xl bg-surface px-3 py-2.5 shadow-soft">
                <p className="text-xs font-bold text-ink-soft">{k.label}</p>
                <p className="mt-0.5 text-[1.375rem] font-extrabold leading-7 tabular-nums text-ink">{k.value}</p>
                <p className="text-xs text-ink-soft">{k.sub}</p>
              </div>
            ))}
          </div>
          {showSteps && <p className="-mt-2 text-xs text-ink-soft">{t.kmHint}</p>}

          {s.nightsByCountry.length > 0 && (
            <section className="rounded-card bg-surface px-3.5 py-3 shadow-soft">
              <h2 className="text-xs font-bold text-ink">{t.nightsTitle}</h2>
              <ul className="mt-2 space-y-1.5">
                {s.nightsByCountry.map((c) => (
                  <li key={c.code} className="flex items-center gap-2">
                    <span aria-hidden="true">{flagEmoji(c.code)}</span>
                    <span className="w-20 shrink-0 truncate text-sm font-semibold text-ink">{name(c.code)}</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-paper-deep">
                      <span className="block h-full rounded-full" style={{ width: `${(c.nights / Math.max(1, s.daysDone)) * 100}%`, background: countryHex(c.code) }} />
                    </span>
                    <span className="w-16 shrink-0 text-end text-xs tabular-nums text-ink-soft">{t.nights.replace("{n}", String(c.nights))}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {showSteps && (
            <section className="rounded-card bg-surface px-3.5 py-3 shadow-soft">
              <h2 className="text-xs font-bold text-ink">{t.stepsTitle}</h2>
              <ul className="mt-1.5 grid grid-cols-2 gap-2">
                {stepData!.parents.map((p) => {
                  const total = totalBetween(stepData!.rows, p.id, trip!.start_date!, today);
                  const avg = dailyAverage(stepData!.rows, p.id, trip!.start_date!, today);
                  return (
                    <li key={p.id}>
                      <p className="text-xs text-ink-soft">{p.name}</p>
                      <p className="text-lg font-extrabold tabular-nums text-ink">{fmt(total)}</p>
                      <p className="text-xs tabular-nums text-ink-soft">{t.kmOf.replace("{n}", fmt(stepsToKm(total)))}</p>
                      {avg !== null && <p className="text-xs tabular-nums text-ink-soft">{t.dailyAvg.replace("{n}", fmt(avg))}</p>}
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          {byCountry.length > 0 && (
            <section className="rounded-card bg-surface px-3.5 py-3 shadow-soft">
              <h2 className="text-xs font-bold text-ink">{t.countryAvgTitle}</h2>
              <table className="mt-2 w-full text-sm">
                <thead>
                  <tr className="text-xs text-ink-soft">
                    <th className="pb-1 text-start font-normal" />
                    {stepData!.parents.map((p) => (
                      <th key={p.id} className="pb-1 text-end font-normal">{p.name}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {byCountry.map((c) => (
                    <tr key={c.code}>
                      <td className="py-1">
                        <span aria-hidden="true" className="me-2">{flagEmoji(c.code)}</span>
                        <span className="font-semibold text-ink">{name(c.code)}</span>
                      </td>
                      {stepData!.parents.map((p) => (
                        <td key={p.id} className="py-1 text-end font-bold tabular-nums text-ink">
                          {c.avg[p.id] === null ? "-" : fmt(c.avg[p.id]!)}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          <section>
            <h2 className="mb-2 text-sm font-bold text-ink">{t.passport}</h2>
            <ul className="grid grid-cols-3 gap-3 rounded-card border border-line bg-paper-deep p-3">
              {stamps.map((st) => {
                const hex = countryHex(st.code);
                return (
                  <li key={st.code} className="flex justify-center">
                    <figure
                      aria-label={t.stampAria.replace("{country}", name(st.code)).replace("{state}", st.earned ? t.earned : t.notYet)}
                      className={`flex aspect-square w-full max-w-[104px] flex-col items-center justify-center rounded-full border-[3px] text-center ${st.earned ? "" : "border-dashed opacity-45 grayscale"}`}
                      style={{ borderColor: hex, color: hex, transform: `rotate(${stampTilt(st.code)}deg)`, boxShadow: st.earned ? `inset 0 0 0 3px var(--surface), inset 0 0 0 5px ${hex}` : undefined }}
                    >
                      <span aria-hidden="true" className="text-2xl leading-7">{flagEmoji(st.code)}</span>
                      <span className="text-xs font-extrabold uppercase leading-4">{name(st.code)}</span>
                      <bdi className="text-xs font-bold leading-4">{st.earned ? formatShortDate(st.firstDate) : t.stampSoon}</bdi>
                    </figure>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}
