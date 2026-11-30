"use client";

import { useEffect, useState } from "react";
import { NO_PENDING, totalPending, type PendingApprovals } from "@/lib/approvals";
import { loadPendingApprovals } from "@/lib/data/pendingApprovals";

/**
 * The parent's approval counts, reloaded whenever the app comes back to the
 * foreground - opening the app from a push notification lands on fresh
 * numbers. null while loading or when tripId is null (not a parent).
 * refreshKey (the pathname, for the bottom bar) reloads when it changes, so
 * the "עוד" dot clears once the parent has approved and moved on.
 *
 * One shared answer for the bottom bar, Today's card and "עוד" (30/11/2026):
 * each used to count on its own, four requests apiece, on every tab switch -
 * from Asia ~240 ms each against the screen being opened. Now a tab switch
 * counts again only while something is waiting (the dot must clear) or once
 * the last count is a minute old; coming back to the app, after 20 s.
 */

const NAV_GAP_MS = 60_000;
const VISIBLE_GAP_MS = 20_000;

let cached: { tripId: string; value: PendingApprovals; at: number } | null = null;
let inFlight: { tripId: string; promise: Promise<PendingApprovals> } | null = null;

function fetchPending(tripId: string): Promise<PendingApprovals> {
  if (inFlight?.tripId === tripId) return inFlight.promise;
  const promise = loadPendingApprovals(tripId)
    .catch(() => NO_PENDING)
    .then((value) => {
      cached = { tripId, value, at: Date.now() };
      return value;
    })
    .finally(() => {
      if (inFlight?.promise === promise) inFlight = null;
    });
  inFlight = { tripId, promise };
  return promise;
}

/** Whether a count for `tripId` is fresh enough to show without asking. */
function isFresh(tripId: string, gapMs: number): boolean {
  if (!cached || cached.tripId !== tripId) return false;
  // something waits: the parent may have just handled it, so ask again
  if (totalPending(cached.value) > 0) return false;
  return Date.now() - cached.at < gapMs;
}

export function usePendingApprovals(
  tripId: string | null,
  refreshKey?: string
): PendingApprovals | null {
  const [pending, setPending] = useState<PendingApprovals | null>(() =>
    tripId && cached?.tripId === tripId ? cached.value : null
  );

  useEffect(() => {
    if (!tripId) return;
    let cancelled = false;
    const load = (gapMs: number) => {
      if (cached?.tripId === tripId) setPending(cached.value);
      if (isFresh(tripId, gapMs)) return;
      void fetchPending(tripId).then((p) => {
        if (!cancelled) setPending(p);
      });
    };
    const onVisible = () => {
      if (document.visibilityState === "visible") load(VISIBLE_GAP_MS);
    };
    load(NAV_GAP_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      cancelled = true;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tripId, refreshKey]);

  return tripId ? pending : null;
}
