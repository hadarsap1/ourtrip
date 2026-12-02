"use client";

import { useEffect } from "react";
import { useMember } from "@/lib/useMember";

// Mounted in the root layout: a guest's app tells the server it was opened
// (00118), on start and when it comes back to the screen. The server merges
// opens less than 30 minutes apart into one visit; this only keeps a phone
// that flips between apps from asking every few seconds. Offline: nothing is
// sent and nothing is kept for later - a visit is "came in now".
// Parents, kids and preview guests never call it (and the server would
// record nothing for them anyway).

const MIN_GAP_MS = 5 * 60_000;
let lastPing = 0;

export function GuestVisitPing() {
  const { member } = useMember();
  const isGuest = member?.role === "guest" && !member.is_preview;

  useEffect(() => {
    if (!isGuest) return;
    const ping = () => {
      if (document.visibilityState !== "visible" || !navigator.onLine) return;
      const now = Date.now();
      if (now - lastPing < MIN_GAP_MS) return;
      lastPing = now;
      void import("@/lib/data/guestActivity")
        .then(({ recordGuestVisit }) => recordGuestVisit())
        .catch(() => {
          lastPing = 0; // try again on the next return to the screen
        });
    };
    ping();
    document.addEventListener("visibilitychange", ping);
    window.addEventListener("online", ping);
    return () => {
      document.removeEventListener("visibilitychange", ping);
      window.removeEventListener("online", ping);
    };
  }, [isGuest]);

  return null;
}
