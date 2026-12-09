"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useSyncExternalStore } from "react";
import { NAV_CAPTURE_SLOT_ID } from "@/components/ui/Fab";
import { isEnabled } from "@/lib/flags";
import { isNavItemActive, tabsForRole } from "@/components/navItems";
import { totalPending } from "@/lib/approvals";
import { strings } from "@/lib/strings";
import { useDeviceRole } from "@/lib/useKidDevice";
import { useMember } from "@/lib/useMember";
import { useNewFeedback } from "@/lib/useNewFeedback";
import { usePendingApprovals } from "@/lib/usePendingApprovals";
import { useUnreadStories } from "@/lib/useUnreadStories";
import { useUnreadWall } from "@/lib/useUnreadWall";

const noopSubscribe = () => () => {};

/** Bottom offset shared by the tab capsule and the capture circle beside it. */
const BAR_BOTTOM = "bottom-[calc(18px+env(safe-area-inset-bottom))]";

export function BottomNav() {
  const pathname = usePathname();
  const { member } = useMember();
  const deviceRole = useDeviceRole();
  const captureOn = useSyncExternalStore(noopSubscribe, () => isEnabled("captureFab"), () => false);
  const role = member?.role ?? deviceRole;
  const unread = useUnreadWall();
  // a guest's unread updates, as a number on their tab (06/12/2026)
  const unreadStories = useUnreadStories().length;
  // A parent's chat sits behind "עוד", as do the approval queues and the
  // likes and comments: one dot on that tab says something new is waiting
  // inside (Hadar 04/11/2026).
  const ownerTrip = role === "owner" && member ? member.trip_id : null;
  const pending = usePendingApprovals(ownerTrip, pathname);
  const fresh = useNewFeedback(ownerTrip, pathname);
  // Photos have a tab of their own (UX pass 06/11/2026): their queue and
  // their new likes show there, and "עוד" carries only what lives inside it.
  const photosWaiting = role === "owner" && pending ? pending.photos : 0;
  const photosHasNews = role === "owner" && photosWaiting === 0 && fresh.photos > 0;
  const moreHasNews =
    role === "owner" &&
    (unread > 0 ||
      (pending ? totalPending(pending) - pending.photos > 0 : false) ||
      fresh.stories + fresh.episodes > 0);

  if (pathname === "/kid-login" || pathname === "/login" || pathname === "/auth/confirm" || pathname.startsWith("/s/") || pathname.startsWith("/join/") || pathname.startsWith("/email-off/") || pathname.startsWith("/legal/")) return null;

  const tabs = tabsForRole(role);
  // A parent gets a slot for the capture button, which renders itself into
  // it (components/ui/Fab.tsx). Apple review 30/11/2026: a tab bar navigates
  // and never acts (HIG, Tab bars), so the slot is no longer a cell of the
  // bar but its own glass circle at the bar's trailing end, the way iOS sets
  // the search button apart. The tabs are evenly spaced again, and the
  // button still covers no content.
  const captureSlot = role === "owner" && captureOn;

  return (
    <>
    {/* A floating capsule (קרם חם, 24/11/2026). Absolute in the body, not
        position:fixed: the body never scrolls and is one screen tall, so this
        pins to the bottom exactly like fixed did, without the iOS WebKit drift
        that a fixed bar had (see the body in app/layout.tsx). <main> scrolls
        under it with --nav-room of bottom padding. Hidden from lg up, where
        the side rail takes over. */}
    <nav
      className={`ot-glass absolute start-3 ${captureSlot ? "end-[90px]" : "end-3"} ${BAR_BOTTOM} z-50 h-[70px] rounded-[32px] px-1.5 shadow-nav lg:hidden`}
      aria-label={strings.nav.bottomBarLabel}
    >
      <ul className="flex h-full items-center justify-around gap-0.5">
        {tabs.map((tab) => {
          const active = isNavItemActive(pathname, tab.href);
          const dot =
            (tab.href === "/messages" && unread > 0) ||
            (tab.href === "/photos" && photosHasNews) ||
            (tab.href === "/more" && moreHasNews);
          const dotLabel =
            tab.href === "/messages"
              ? strings.nav.unreadMessages
              : tab.href === "/photos"
                ? strings.more.newFeedback
                : strings.nav.moreHasNews;
          return (
            <li key={tab.href} className="flex min-w-0 flex-1 justify-center">
              <Link
                href={tab.href}
                aria-current={active ? "page" : undefined}
                // The open tab: brand colour on a soft capsule (Apple polish
                // 30/11/2026), still a shape and not only a colour.
                // px-0.5: at 360 beside the capture circle a tab is ~51px,
                // and "תמונות" needs about 43 of it
                className={`ot-press flex h-[56px] w-full max-w-[78px] flex-col items-center justify-center gap-0.5 rounded-[24px] px-0.5 transition-colors ${
                  active ? "bg-green-soft text-green" : "text-nav-idle"
                }`}
              >
                <span className="relative">
                  <tab.Icon className="h-[22px] w-[22px]" strokeWidth={active ? 2.2 : 2} />
                  {dot && (
                    <span
                      className="absolute -end-1 -top-0.5 h-[9px] w-[9px] rounded-full bg-coral ring-2 ring-surface"
                      role="status"
                      aria-label={dotLabel}
                    />
                  )}
                  {tab.href === "/stories" && unreadStories > 0 && (
                    <span
                      className="absolute -end-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-xs font-bold text-on-coral ring-2 ring-surface"
                      role="status"
                      aria-label={strings.nav.unreadStories.replace("{n}", String(unreadStories))}
                    >
                      {unreadStories > 9 ? "9+" : unreadStories}
                    </span>
                  )}
                  {tab.href === "/photos" && photosWaiting > 0 && (
                    <span
                      className="absolute -end-2.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-coral px-1 text-xs font-bold text-on-coral ring-2 ring-surface"
                      role="status"
                      aria-label={strings.nav.photosWaiting.replace("{n}", String(photosWaiting))}
                    >
                      {photosWaiting > 9 ? "9+" : photosWaiting}
                    </span>
                  )}
                </span>
                <span className={`max-w-full truncate text-xs leading-4 ${active ? "font-semibold" : "font-medium"}`}>
                  {tab.label}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
    {/* empty:invisible - on a screen where neither capture button renders,
        no blank glass circle is left behind */}
    {captureSlot && (
      <div
        id={NAV_CAPTURE_SLOT_ID}
        className={`ot-glass absolute end-3 ${BAR_BOTTOM} z-50 grid h-[70px] w-[70px] place-items-center rounded-full shadow-nav empty:invisible lg:hidden`}
      />
    )}
    </>
  );
}
