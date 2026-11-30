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

  // The trip in one card (span, how much is planned, the jump), the metro
  // line in its own card.
  return (
    <div className="space-y-3">
      {/* a white card with one big number (Apple review 30/11/2026: the
          green hero stays on Today and "where we've been" only) */}
      <section className="ot-surface px-5 pt-4 pb-4">
        <div className="flex items-start justify-between gap-3">
          <p className="min-w-0 text-[0.8125rem] font-medium text-muted">
            {strings.itinerary.tripSpan
              .replace("{days}", String(days))
              .replace("{legs}", String(legs.length))
              .replace("{countries}", String(countries))}
          </p>
          <button
            type="button"
            onClick={onJump}
            className="ot-press -mt-1 min-h-9 shrink-0 rounded-full bg-green-soft px-3.5 text-[0.9375rem] font-semibold text-green"
          >
            {current ? strings.itinerary.jumpToday : strings.itinerary.jumpNext}
          </button>
        </div>
        <p className="mt-1 text-[1.625rem] font-bold leading-tight text-ink">
          {strings.itinerary.tripPlanned.replace("{done}", String(planned))}
        </p>
        <div className="mt-3 flex items-center gap-2.5">
          <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-track">
            <span className="block h-full rounded-full bg-green" style={{ width: `${pct}%` }} />
          </span>
          <bdi className="shrink-0 text-[0.9375rem] font-semibold tabular-nums text-muted">{pct}%</bdi>
        </div>
      </section>
      {metro && (
        <section className="ot-surface px-3 pt-2 pb-1">
          <MetroLine
            onOpen={onOpenLeg}
            legs={legs.map((leg) => ({
              key: leg.key,
              label: leg.transitTo
                ? strings.visited.transitTo.replace("{place}", leg.transitTo)
                : (leg.stretch.locationName ?? (leg.stretch.countryCode ? countryName(leg.stretch.countryCode) : "")),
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
