"use client";

import { Banner } from "@/components/ui/Banner";
import { useCallback, useEffect, useRef, useState } from "react";
import { Toast } from "@/components/Toast";
import {
  currentPushState,
  disablePush,
  enablePush,
  isIos,
  isStandalone,
  type PushState,
} from "@/lib/push";
import {
  CalendarIcon,
  CameraIcon,
  HeartIcon,
  MessagesIcon,
  PlaneIcon,
  RainIcon,
} from "@/components/icons";
import { strings } from "@/lib/strings";

export function NotificationsScreen() {
  const s = strings.notifications;
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  useEffect(() => {
    void currentPushState().then(setState);
  }, []);

  // iOS before install: Web Push is unavailable until added to the home screen.
  const iosNeedsInstall = isIos() && !isStandalone();

  const onEnable = useCallback(async () => {
    setBusy(true);
    try {
      const next = await enablePush();
      setState(next);
      if (next === "denied") showToast(s.denied);
    } catch (err) {
      showToast((err as Error).message === "missing_vapid_key" ? s.missingKey : s.error);
    } finally {
      setBusy(false);
    }
  }, [s, showToast]);

  const onDisable = useCallback(async () => {
    setBusy(true);
    try {
      await disablePush();
      setState("default");
    } finally {
      setBusy(false);
    }
  }, []);

  return (
    <div className="mx-auto max-w-lg space-y-5 px-[18px] pt-6 pb-8">
      <header>
        <h1 className="ot-title">{s.title}</h1>
        <p className="mt-1 text-sm text-ink-soft">{s.subtitle}</p>
      </header>

      {/* what we send */}
      {/* what we send: an iOS grouped list with a colored icon per kind */}
      <section>
        <h2 className="ot-section">{s.whatTitle}</h2>
        <ul className="ot-group">
          <li className="ot-row min-h-[52px]">
            <span className="ot-tile bg-cat-ins">
              <RainIcon strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink">{s.whatWeather}</span>
          </li>
          <li className="ot-row min-h-[52px]">
            <span className="ot-tile bg-cat-flight">
              <PlaneIcon strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink">{s.whatCheckin}</span>
          </li>
          <li className="ot-row min-h-[52px]">
            <span className="ot-tile bg-cat-food">
              <CalendarIcon strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink">{s.whatTomorrow}</span>
          </li>
          <li className="ot-row min-h-[52px]">
            <span className="ot-tile bg-cat-transport">
              <MessagesIcon strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink">{s.whatWall}</span>
          </li>
          <li className="ot-row min-h-[52px]">
            <span className="ot-tile bg-cat-shop">
              <CameraIcon strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink">{s.whatPhoto}</span>
          </li>
          <li className="ot-row min-h-[52px]">
            <span className="ot-tile bg-cat-activity">
              <HeartIcon strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1 text-[0.9375rem] leading-snug text-ink">{s.whatFeedback}</span>
          </li>
        </ul>
      </section>

      {/* control - iOS-before-install always shows the install steps first,
          since Web Push can't work until the PWA is on the home screen */}
      {iosNeedsInstall ? (
        <section className="rounded-2xl border border-sun/30 bg-sun-tint p-4">
          <h2 className="mb-3 font-semibold text-sun-deep">{s.iosTitle}</h2>
          <ol className="space-y-2 text-sm text-sun-deep">
            <li className="flex gap-2"><span className="font-bold">1.</span>{s.iosStep1}</li>
            <li className="flex gap-2"><span className="font-bold">2.</span>{s.iosStep2}</li>
            <li className="flex gap-2"><span className="font-bold">3.</span>{s.iosStep3}</li>
            <li className="flex gap-2"><span className="font-bold">4.</span>{s.iosStep4}</li>
          </ol>
        </section>
      ) : state === "unsupported" ? (
        <p className="rounded-2xl bg-paper-deep p-4 text-center text-sm text-ink-soft">
          {s.unsupported}
        </p>
      ) : state === "denied" ? (
        <Banner tone="danger">{s.denied}</Banner>
      ) : state === "subscribed" ? (
        <div className="space-y-3">
          <p className="rounded-2xl bg-sea-tint p-4 text-center text-sm font-medium text-sea">
            {s.enabled}
          </p>
          <button
            type="button"
            onClick={onDisable}
            disabled={busy}
            className="w-full rounded-2xl bg-surface py-3 font-medium text-ink-soft disabled:opacity-50 shadow-soft ot-press"
          >
            {s.disable}
          </button>
        </div>
      ) : state === "default" ? (
        <button
          type="button"
          onClick={onEnable}
          disabled={busy}
          className="w-full rounded-2xl bg-sea py-3.5 font-semibold text-on-sea shadow-sm disabled:opacity-50"
        >
          {busy ? s.working : s.enable}
        </button>
      ) : null}

      <Toast message={toast} />
    </div>
  );
}
