"use client";

import { useEffect, useSyncExternalStore } from "react";
import { listStoryStamps } from "@/lib/data/stories";
import { getActiveTrip } from "@/lib/data/trip";
import { readState, subscribeStoriesRead, unreadIds, type StoryStamp } from "@/lib/storiesRead";
import { useMember } from "@/lib/useMember";

/**
 * The updates a guest has not read yet, for the badge on the "עדכונים" tab
 * and the rail (Hadar 06/12/2026). One module-level store for every consumer
 * (like useUnreadWall): the stamps are read once per member, again when the
 * app comes back to the foreground, and whenever the guest home or the feed
 * asks (refreshUnreadStories). Reading a card drops the count at once.
 *
 * The stamps are the guest's own read of posts (RLS: approved, in their
 * groups); nothing here widens it.
 */

let stamps: StoryStamp[] = [];
let stampsFor: string | null = null;
let unread: string[] = [];
const listeners = new Set<() => void>();
let inFlight = false;

function recompute(memberId: string): void {
  const next = unreadIds(stamps, readState(memberId));
  if (next.length === unread.length && next.every((id, i) => id === unread[i])) return;
  unread = next;
  for (const notify of listeners) notify();
}

/** Re-reads which updates exist (after the home or the feed loaded). */
export async function refreshUnreadStories(memberId: string): Promise<void> {
  if (inFlight) return;
  inFlight = true;
  try {
    // taken before the first fetch, so the starting point is the home's last
    // visit and not the moment the home moved it (lib/storiesRead.ts)
    readState(memberId);
    const trip = await getActiveTrip();
    if (!trip) return;
    const next = await listStoryStamps(trip.id).catch(() => null);
    if (!next) return;
    stamps = next;
    stampsFor = memberId;
    recompute(memberId);
  } finally {
    inFlight = false;
  }
}

function subscribe(notify: () => void): () => void {
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
  };
}

/** The unread update ids, newest stamp order as the server gave them; [] for
 *  anyone but a guest. */
export function useUnreadStories(): string[] {
  const { member } = useMember();
  const guestId = member?.role === "guest" ? member.id : null;

  useEffect(() => {
    if (!guestId) return;
    if (stampsFor !== guestId) {
      stamps = [];
      void refreshUnreadStories(guestId);
    }
    const onRead = () => recompute(guestId);
    const offRead = subscribeStoriesRead(onRead);
    const onVisible = () => {
      if (document.visibilityState === "visible") void refreshUnreadStories(guestId);
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      offRead();
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [guestId]);

  const ids = useSyncExternalStore(subscribe, () => unread, () => EMPTY);
  return guestId ? ids : EMPTY;
}

const EMPTY: string[] = [];
