"use client";

import type { LegOverview } from "@/lib/itineraryOverview";
import { strings } from "@/lib/strings";
import { isEnabled } from "@/lib/flags";
import { countryName } from "@/lib/data/emergency";
import { MetroLine } from "./MetroLine";

/**
 * The whole trip in one line, above the legs.
 *
 * Fourteen collapsed rows answer "what is the shape of this trip" but not
 * "how far along is the planning", and that second question was the one the
 * old list made impossible: 230 cards with two of them filled looks exactly
 * like 230 cards with none.
 */
export function TripSummary({
  legs,
  onJump,
  onOpenLeg,
}: {
  legs: LegOverview[];
  onJump: () => void;
  /** Trip overview (2.5): open one stay from the metro line. */
  onOpenLeg?: (key: string) => void;
}) {
  const days = legs.reduce((sum, leg) => sum + leg.dayCount, 0);
  const planned = legs.reduce((sum, leg) => sum + leg.daysPlanned, 0);
  const countries = new Set(
    legs.map((leg) => leg.stretch.countryCode).filter(Boolean)
  ).size;
  const current = legs.find((leg) => leg.phase === "current");

  const pct = days === 0 ? 0 : Math.round((planned / days) * 100);
  const metro = onOpenLeg && isEnabled("tripOverview");

  // Apple polish (30/11/2026): the trip as a hero card on the postcard sage
  // (span, how much is planned, the jump), the metro line in its own card.
  return (
    <div className="space-y-3">
      <section className="ot-band relative overflow-hidden rounded-[26px] px-5 pt-4 pb-4 shadow-[var(--shadow-hero)]">
        <span aria-hidden="true" className="pointer-events-none absolute -end-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
        <div className="relative flex items-start justify-between gap-3">
          <p className="min-w-0 text-[0.8125rem] font-medium text-white/80">
            {strings.itinerary.tripSpan
              .replace("{days}", String(days))
              .replace("{legs}", String(legs.length))
              .replace("{countries}", String(countries))}
          </p>
          <button
            type="button"
            onClick={onJump}
            className="ot-press -mt-1 min-h-9 shrink-0 rounded-full bg-white/20 px-3.5 text-[0.9375rem] font-semibold text-white backdrop-blur-md"
          >
            {current ? strings.itinerary.jumpToday : strings.itinerary.jumpNext}
          </button>
        </div>
        <p className="relative mt-1 text-[1.625rem] font-semibold leading-tight">
          {strings.itinerary.tripPlanned.replace("{done}", String(planned))}
        </p>
        <div className="relative mt-3 flex items-center gap-2.5">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/25">
            <span className="block h-full rounded-full bg-white" style={{ width: `${pct}%` }} />
          </span>
          <bdi className="shrink-0 text-[0.9375rem] font-semibold tabular-nums text-white/90">{pct}%</bdi>
        </div>
      </section>
      {metro && (
        <section className="ot-surface px-3 pt-2 pb-1">
          <MetroLine
            onOpen={onOpenLeg}
            legs={legs.map((leg) => ({
              key: leg.key,
              label: leg.stretch.locationName ?? (leg.stretch.countryCode ? countryName(leg.stretch.countryCode) : ""),
              countryCode: leg.stretch.countryCode,
              from: leg.stretch.from,
              to: leg.stretch.to,
              nights: leg.dayCount,
              phase: leg.phase,
            }))}
          />
        </section>
      )}
    </div>
  );
}
