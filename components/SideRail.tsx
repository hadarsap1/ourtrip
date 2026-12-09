"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  isNavItemActive,
  ownerRailGroups,
  ownerTabs,
  tabsForRole,
  type NavItem,
} from "@/components/navItems";
import { strings } from "@/lib/strings";
import { useDeviceRole } from "@/lib/useKidDevice";
import { useMember } from "@/lib/useMember";
import { useUnreadStories } from "@/lib/useUnreadStories";
import { useUnreadWall } from "@/lib/useUnreadWall";

function RailRow({
  item,
  active,
  compact = false,
  badge = 0,
}: {
  item: NavItem;
  active: boolean;
  compact?: boolean;
  badge?: number;
}) {
  return (
    <Link
      href={item.href}
      // the rail lists every screen; prefetching all on sight cost a request
      // each (perf review 24/11/2026). The bottom bar keeps its prefetch.
      prefetch={false}
      aria-current={active ? "page" : undefined}
      className={`flex items-center gap-[11px] rounded-xl px-3 transition-colors ${
        compact ? "py-[9px]" : "py-2.5"
      } ${
        active
          ? "bg-surface font-bold text-sea-deep"
          : "font-medium text-ink-soft hover:bg-surface/60"
      }`}
    >
      <span className="relative shrink-0">
        <item.Icon className="h-5 w-5" strokeWidth={1.7} />
        {badge > 0 && (
          <span className="absolute -end-2 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-alert px-1 text-xs font-bold text-on-alert">
            {badge > 9 ? "9+" : badge}
          </span>
        )}
      </span>
      <span className="truncate text-sm">{item.label}</span>
    </Link>
  );
}

/**
 * Desktop navigation. From `lg` up the bottom tab bar is replaced by this rail
 * pinned to the inline-start edge (the right, in RTL), so the content column no
 * longer sits as a 512px strip in the middle of an empty viewport.
 *
 * Owners get the full map - the four primary destinations, then every
 * destination that hides behind "עוד" on mobile, in the same groups and the
 * same order MoreScreen uses, then the emergency page. It has to be the full
 * map: the rail drops the "עוד" tab, so anything missing from it cannot be
 * reached on a desktop at all. Kids and guests get exactly the tabs their
 * bottom bar already shows and nothing more; the rail is extra room, not extra
 * access.
 */
export function SideRail() {
  const pathname = usePathname();
  const { member } = useMember();
  const deviceRole = useDeviceRole();
  const role = member?.role ?? deviceRole;
  const unread = useUnreadWall();
  const unreadStories = useUnreadStories().length;
  const badgeFor = (href: string) => (href === "/messages" ? unread : href === "/stories" ? unreadStories : 0);

  if (pathname === "/kid-login" || pathname === "/login" || pathname === "/auth/confirm" || pathname.startsWith("/s/") || pathname.startsWith("/join/") || pathname.startsWith("/email-off/") || pathname.startsWith("/legal/")) return null;

  const isOwner = role === "owner";
  const primary = isOwner
    ? ownerTabs.filter((t) => t.href !== "/more")
    : tabsForRole(role);

  return (
    <nav
      // border-e is the rail's content-facing edge in RTL.
      className="fixed inset-y-0 start-0 z-40 hidden w-[216px] flex-col gap-[26px] overflow-hidden border-e border-line bg-surface-2 px-[18px] py-[26px] lg:flex"
      aria-label={strings.nav.railLabel}
    >
      <div className="flex items-center gap-[9px] ps-1.5">
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand badge */}
        <img
          src="/sovev/badge-192.webp"
          alt=""
          // the rail is display:none below lg; lazy keeps phones from
          // fetching a picture they never show
          loading="lazy"
          className="h-8 w-8 shrink-0 rounded-full border-2 border-ink object-cover"
        />
        <span className="sovev-display text-lg text-ink">{strings.appName}</span>
      </div>

      {/* The full map is taller than a laptop viewport, so THIS scrolls and the
          nav itself does not. That keeps the emergency link below it in view
          without a scroll - as a sticky inside one scroller it floated over the
          rows behind it, which looked like a rendering fault. */}
      <div className="flex min-h-0 flex-1 flex-col gap-[26px] overflow-y-auto">
        <div className="flex flex-col gap-[3px]">
          {primary.map((item) => (
            <RailRow
              key={item.href}
              item={item}
              active={isNavItemActive(pathname, item.href)}
              badge={badgeFor(item.href)}
            />
          ))}
        </div>

        {isOwner && (
          <>
            <div className="h-px bg-line" aria-hidden="true" />
            {ownerRailGroups.map((group) => (
              <div key={group.label} className="flex flex-col gap-[3px]">
                <p className="ot-kicker px-3 pb-1.5">{group.label}</p>
                {group.items.map((item) => (
                  <RailRow
                    key={item.href}
                    item={item}
                    active={isNavItemActive(pathname, item.href)}
                    compact
                    badge={badgeFor(item.href)}
                  />
                ))}
              </div>
            ))}
          </>
        )}
      </div>

      {isOwner && (
        <Link
          href="/emergency"
          className="flex shrink-0 items-center gap-2.5 rounded-xl bg-alert-tint px-3 py-[11px] text-alert"
        >
          <span
            className="rounded-md border-[1.4px] border-alert/35 px-[5px] py-0.5 text-xs font-extrabold tracking-[0.06em]"
            aria-hidden="true"
          >
            {strings.emergency.sos}
          </span>
          <span className="text-sm font-bold">
            {strings.more.menuEmergency}
          </span>
        </Link>
      )}
    </nav>
  );
}
