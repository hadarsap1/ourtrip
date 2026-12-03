// Web Push subscription helpers (SPEC 2.14). The service worker owns the
// `push` / `notificationclick` handlers; this module manages the browser-side
// subscription lifecycle and mirrors it into push_subscriptions.

import { deleteSubscription, saveSubscription } from "@/lib/data/push";

export type PushState = "unsupported" | "denied" | "default" | "subscribed";

const VAPID_PUBLIC_KEY = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "";

/** Push needs SW + PushManager + Notification. On iOS these exist only when the
 *  PWA is installed to the home screen - hence the install-instructions screen. */
export function isPushSupported(): boolean {
  return (
    typeof window !== "undefined" &&
    "serviceWorker" in navigator &&
    "PushManager" in window &&
    "Notification" in window
  );
}

/** iOS/iPadOS Safari: Web Push only works from an installed (standalone) PWA. */
export function isIos(): boolean {
  if (typeof navigator === "undefined") return false;
  return (
    /iP(hone|ad|od)/.test(navigator.userAgent) ||
    // iPadOS reports as Mac; detect touch-capable "Mac"
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)
  );
}

export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia?.("(display-mode: standalone)").matches ||
    (navigator as unknown as { standalone?: boolean }).standalone === true
  );
}

function urlBase64ToUint8Array(base64: string): Uint8Array {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const b64 = (base64 + padding).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(b64);
  const arr = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) arr[i] = raw.charCodeAt(i);
  return arr;
}

export async function currentPushState(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  try {
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub) return "subscribed";
  } catch {
    // fall through
  }
  return Notification.permission === "granted" ? "default" : "default";
}

/** Requests permission (if needed), subscribes, and stores the subscription. */
export async function enablePush(): Promise<PushState> {
  if (!isPushSupported()) return "unsupported";
  if (!VAPID_PUBLIC_KEY) throw new Error("missing_vapid_key");

  const permission =
    Notification.permission === "granted"
      ? "granted"
      : await Notification.requestPermission();
  if (permission !== "granted") return "denied";

  const reg = await navigator.serviceWorker.ready;
  let sub = await reg.pushManager.getSubscription();
  if (!sub) {
    sub = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      // Uint8Array is a valid BufferSource at runtime; the cast sidesteps the
      // ArrayBufferLike/SharedArrayBuffer narrowing in newer TS lib types.
      applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY) as BufferSource,
    });
  }
  await saveSubscription(sub);
  return "subscribed";
}

export async function disablePush(): Promise<void> {
  if (!isPushSupported()) return;
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (!sub) return;
  const endpoint = sub.endpoint;
  await sub.unsubscribe().catch(() => {});
  await deleteSubscription(endpoint);
}

/** The app is open: the comments and likes it was waiting to tell about are
 *  here now, so their notification goes and the number on the app icon is
 *  cleared (00104, public/sw.js). Best effort - no Badging API, no worker or
 *  a blocked call changes nothing on screen. */
export async function clearFeedbackBadge(): Promise<void> {
  return clearNotifications("feedback");
}

/** The screen a notification was about is open: that notification goes, and
 *  the number on the app icon is what is left (a friend chat, 00112). Best
 *  effort, as above. */
export async function clearNotifications(tag: string): Promise<void> {
  return clearShown((n) => n.tag === tag, [tag]);
}

/** "סמן הכל כנקרא" (Hadar 03/12/2026): every notification of this app on the
 *  device goes at once, and the number on the app icon with them. */
export async function clearAllNotifications(): Promise<void> {
  return clearShown(() => true, null);
}

// The worker's running count per tag (public/sw.js PUSH_COUNTS_KEY): the
// number on a folded notification and on the app icon come from it, so a
// clear here resets it too - else the next push would go on from the old sum.
const META_CACHE = "ourtrip-meta-v1";
const PUSH_COUNTS_KEY = "/__ourtrip/push-counts";
type PushCounts = Record<string, { count: number; badge: boolean }>;

async function readPushCounts(): Promise<PushCounts> {
  try {
    const res = await (await caches.open(META_CACHE)).match(PUSH_COUNTS_KEY);
    const parsed: unknown = res ? await res.json() : null;
    return parsed && typeof parsed === "object" ? (parsed as PushCounts) : {};
  } catch {
    return {};
  }
}

async function clearShown(close: (n: Notification) => boolean, tags: string[] | null): Promise<void> {
  if (typeof navigator === "undefined" || !("serviceWorker" in navigator)) return;
  try {
    const reg = await navigator.serviceWorker.getRegistration();
    const showing = reg ? await reg.getNotifications() : [];
    for (const n of showing) if (close(n)) n.close();

    const counts = await readPushCounts();
    if (tags === null) for (const key of Object.keys(counts)) delete counts[key];
    else for (const tag of tags) delete counts[tag];
    if (typeof caches !== "undefined") {
      await (await caches.open(META_CACHE)).put(
        PUSH_COUNTS_KEY,
        new Response(JSON.stringify(counts), { headers: { "content-type": "application/json" } })
      );
    }

    // what is left: the stored count of each badge tag still showing
    const left = showing.filter((n) => !close(n));
    const leftTags = new Set(left.map((n) => n.tag));
    let badge = 0;
    for (const [tag, entry] of Object.entries(counts)) {
      if (entry?.badge && leftTags.has(tag)) badge += Number(entry.count) || 0;
    }
    badge += left.filter((n) => !n.tag && n.data?.badge).length;
    if (badge > 0) await navigator.setAppBadge?.(badge);
    else await navigator.clearAppBadge?.();
  } catch {
    // best effort
  }
}
