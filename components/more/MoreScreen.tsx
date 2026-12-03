"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore, type ComponentType } from "react";
import { FLAG_DEFAULTS, isEnabled } from "@/lib/flags";
import {
  BellIcon,
  BulbIcon,
  DocumentIcon,
  ChecklistIcon,
  PlaneIcon,
  ChevronForwardIcon,
  SettingsIcon,
  CoinIcon,
  type IconProps,
  JournalIcon,
  MailIcon,
  FlaskIcon,
  GlobeIcon,
  JarIcon,
  MapIcon,
  MessagesIcon,
  MicIcon,
  OptionsIcon,
  PersonIcon,
  PhrasebookIcon,
  SparkleIcon,
  VisaIcon,
} from "@/components/icons";
import { countryName } from "@/lib/data/emergency";
import { loadMoreCounts, type MoreCounts } from "@/lib/data/moreCounts";
import { pushRecentMore, readRecentMore } from "@/lib/recentMore";
import { useMember } from "@/lib/useMember";
import { useNewFeedback } from "@/lib/useNewFeedback";
import { useUnreadWall } from "@/lib/useUnreadWall";
import { usePendingApprovals } from "@/lib/usePendingApprovals";
import { strings } from "@/lib/strings";
import { PageHeader } from "@/components/ui/PageHeader";
import { GroupRow } from "@/components/ui/Group";

type Tile = {
  href: string;
  label: string;
  Icon: ComponentType<IconProps>;
  /** null while the counts are still loading, so the row doesn't flash a 0. */
  count: number | null;
  /** the icon tile's background class */
  tone?: string;
  badge?: number;
  /** A new like or comment from someone else (00081): a dot, unless the
   *  number badge is already there. */
  dot?: boolean;
  /** a planning row's state ("3 מכשירים"), shown in place of the count */
  state?: string | null;
};

type AdminRow = {
  href: string;
  tone?: string;
  label: string;
  Icon: ComponentType<IconProps>;
  state: string | null;
  /** Waiting for a parent: shown in place of the state, in red. */
  badge?: number;
};

/** Apple polish (30/11/2026): each group is an iOS inset grouped list -
 *  a colored rounded-square icon, the label, its count or state, a chevron.
 *  Same groups and order as the tiles before it. */
function TileList({ tiles }: { tiles: Tile[] }) {
  return (
    <ul className="ot-group">
      {tiles.map((tile) => (
        <GroupRow
          key={tile.href}
          href={tile.href}
          Icon={tile.Icon}
          tone={tile.tone ?? "bg-green"}
          label={tile.label}
          value={tile.state ?? (tile.count !== null && tile.count > 0 ? <bdi>{tile.count}</bdi> : null)}
          badge={tile.badge}
          dot={tile.dot}
          dotLabel={strings.more.newFeedback}
        />
      ))}
    </ul>
  );
}

const noopSubscribe = () => () => {};

export function MoreScreen() {
  const statsOn = useSyncExternalStore(noopSubscribe, () => isEnabled("statsStamps"), () => false);
  const [counts, setCounts] = useState<MoreCounts | null>(null);
  // Read on the client only (server snapshot is empty), so hydration matches.
  // Joined to a string so the snapshot is stable between renders.
  const recentKey = useSyncExternalStore(noopSubscribe, () => readRecentMore().join("|"), () => "");
  const recent = recentKey ? recentKey.split("|") : [];
  const { member } = useMember();
  // what waits for approval - a parent's queue only (join requests are owner-only)
  const pending = usePendingApprovals(member?.role === "owner" ? member.trip_id : null);
  // new chat messages from the kids, the guests or the other parent
  const unreadWall = useUnreadWall();
  // new likes and comments from others on updates, photos and episodes
  const fresh = useNewFeedback(member?.role === "owner" ? member.trip_id : null);

  useEffect(() => {
    let cancelled = false;
    void loadMoreCounts().then((c) => {
      if (!cancelled) setCounts(c);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // A kid gets here from the settings screen's back arrow. The vault and the
  // planning rows are the parents' (RoleGate turns a kid away from each), so
  // they are not offered (QA 15/11/2026). Cosmetic: RLS is the boundary.
  const isKid = member?.role === "kid";

  const n = (value: number | undefined) => (counts ? (value ?? 0) : null);

  // Grouped by when you reach for them (UX pass 06/11/2026): "בדרך" is what
  // you need out on the street, the memories are what you share. Photos left
  // this screen for the bottom bar; the documents vault took their place here.
  const onTheRoad: Tile[] = [
    {
      href: "/recommend",
      tone: "bg-cat-activity",
      label: strings.more.menuRecommend,
      Icon: SparkleIcon,
      count: n(counts?.recommendations),
    },
    {
      href: "/map",
      tone: "bg-cat-transport",
      label: strings.more.menuMap,
      Icon: MapIcon,
      count: n(counts?.mapPins),
    },
    {
      href: "/phrasebook",
      tone: "bg-cat-ins",
      label: strings.more.menuPhrasebook,
      Icon: PhrasebookIcon,
      count: n(counts?.phrases),
    },
    {
      href: "/documents",
      tone: "bg-cat-doc",
      // No counter: moreCounts does not read the vault, and kids and guests
      // are refused it by RLS anyway - this screen is a parent's.
      label: strings.nav.documents,
      Icon: DocumentIcon,
      count: null,
    },
  ];

  // The updates (00078), the chat and the podcast; the memory book opens from
  // the updates. The facts and the numbers are the trip told back to you.
  const memories: Tile[] = [
    {
      href: "/stories",
      tone: "bg-cat-food",
      label: strings.more.menuJournal,
      Icon: JournalIcon,
      count: n(counts?.stories),
      badge: pending?.stories,
      dot: fresh.stories > 0,
    },
    {
      href: "/messages",
      tone: "bg-cat-flight",
      label: strings.more.menuMessages,
      Icon: MessagesIcon,
      count: n(counts?.messages),
      badge: unreadWall,
    },
    {
      href: "/podcast",
      tone: "bg-cat-lodging",
      label: strings.more.menuPodcast,
      Icon: MicIcon,
      count: n(counts?.episodes),
      badge: pending?.episodes,
      dot: fresh.episodes > 0,
    },
    {
      href: "/facts",
      tone: "bg-warning",
      // No counter: moreCounts does not tally destination_facts, and a tile
      // showing 0 would read as "broken" rather than "none written yet".
      label: strings.facts.navLabel,
      Icon: BulbIcon,
      count: null,
    },
    {
      href: "/jar",
      tone: "bg-cat-shop",
      label: strings.jar.navLabel,
      Icon: JarIcon,
      count: null,
    },
    ...(statsOn
      ? [{ href: "/stats", label: strings.more.menuStats, Icon: GlobeIcon, count: null, tone: "bg-cat-ins" } satisfies Tile]
      : []),
  ];

  // These are settings, not destinations, so they get a list rather than tiles
  // - and each says what state it is in.
  const admin: AdminRow[] = [
    {
      href: "/options",
      tone: "bg-cat-other",
      label: strings.more.menuOptions,
      Icon: OptionsIcon,
      state: counts ? strings.more.optionsState.replace("{n}", String(counts.options)) : null,
    },
    {
      href: "/checklists",
      tone: "bg-cat-transport",
      label: strings.more.menuChecklists,
      Icon: ChecklistIcon,
      state: counts
        ? strings.more.checklistState
            .replace("{done}", String(counts.checklistDone))
            .replace("{total}", String(counts.checklistTotal))
        : null,
    },
    ...(FLAG_DEFAULTS.pocketMoney
      ? [{ href: "/pocket", tone: "bg-warning", label: strings.more.menuPocket, Icon: CoinIcon, state: strings.more.pocketState }]
      : []),
    {
      href: "/kids",
      tone: "bg-cat-flight",
      label: strings.more.menuKids,
      Icon: PersonIcon,
      state: counts
        ? strings.more.devicesState.replace("{n}", String(counts.kidDevices))
        : null,
    },
    {
      href: "/learning",
      tone: "bg-cat-activity",
      label: strings.learning.menu,
      Icon: BulbIcon,
      state: null,
    },
    {
      href: "/friends",
      tone: "bg-cat-shop",
      label: strings.friends.ownerTitle,
      Icon: PersonIcon,
      state: counts
        ? counts.kidChats === 1
          ? strings.more.chatsStateOne
          : strings.more.chatsState.replace("{n}", String(counts.kidChats))
        : null,
    },
    {
      href: "/guests",
      tone: "bg-cat-lodging",
      label: strings.more.menuGuests,
      Icon: MailIcon,
      state: counts
        ? strings.more.guestsState.replace("{n}", String(counts.guests))
        : null,
      badge: pending?.guestRequests,
    },
    {
      href: "/notifications",
      tone: "bg-cat-food",
      label: strings.more.menuNotifications,
      Icon: BellIcon,
      state: strings.more.notificationsState,
    },
    {
      href: "/ready",
      tone: "bg-cat-ins",
      label: strings.ready.menu,
      Icon: PlaneIcon,
      state: null,
    },
    {
      href: "/visas",
      tone: "bg-cat-doc",
      label: strings.more.menuVisas,
      Icon: VisaIcon,
      state: strings.more.visasState,
    },
  ];

  // the planning rows as tiles too (P2: "the same tile style")
  const adminTiles: Tile[] = admin.map((row) => ({
    href: row.href,
    label: row.label,
    Icon: row.Icon,
    tone: row.tone,
    count: null,
    badge: row.badge,
    // the red count says what waits; the row keeps its own state beside it
    state: row.state,
  }));

  const roadTiles = isKid ? onTheRoad.filter((t) => t.href !== "/documents") : onTheRoad;
  const shown = [...roadTiles, ...memories, ...(isKid ? [] : adminTiles)];
  const recentTiles = recent
    .map((href) => shown.find((t) => t.href === href))
    .filter((t): t is Tile => t !== undefined);

  return (
    // One listener for every row: remembers which destination was opened.
    <div
      onClickCapture={(e) => {
        const href = (e.target as Element).closest("a")?.getAttribute("href");
        if (href && shown.some((t) => t.href === href)) pushRecentMore(href);
      }}
      className="mx-auto flex min-h-full max-w-lg flex-col gap-5 px-[18px] pt-[26px] pb-4 sm:max-w-2xl lg:max-w-4xl">
      <PageHeader
        title={strings.nav.more}
        end={
          // Theme, steps, backup live in Settings - More stays a menu.
          <Link
            href="/settings"
            aria-label={strings.settings.title}
            className="ot-press flex h-11 w-11 items-center justify-center rounded-full bg-surface text-green shadow-soft"
          >
            <SettingsIcon className="h-[22px] w-[22px]" />
          </Link>
        }
      />

      {recentTiles.length > 0 && (
        <section>
          <h2 className="ot-section">{strings.more.groupRecent}</h2>
          <TileList tiles={recentTiles} />
        </section>
      )}

      <section>
        <h2 className="ot-section">{strings.more.groupOnTheRoad}</h2>
        <TileList tiles={roadTiles} />
      </section>

      <section>
        <h2 className="ot-section">{strings.more.groupMemories}</h2>
        <TileList tiles={memories} />
      </section>

      {!isKid && (
        <section>
          <h2 className="ot-section">{strings.more.groupFamily}</h2>
          <TileList tiles={adminTiles} />
        </section>
      )}

      {/* the guest preview starts in Settings, where its groups are chosen */}
      {member?.role === "owner" && (
        <Link
          href="/settings#preview"
          className="ot-group ot-row min-h-14"
        >
          <span className="ot-tile bg-green">
            <FlaskIcon strokeWidth={2.1} />
          </span>
          <span className="min-w-0 flex-1 text-[0.9375rem] text-muted">{strings.more.previewHint}</span>
          <span className="shrink-0 rounded-full bg-green-soft px-3.5 py-1.5 text-[0.9375rem] font-bold text-green">
            {strings.more.previewCta}
          </span>
        </Link>
      )}

      {/* Emergency stays visually separate and unmistakable. Naming the country
          you'd land on is the difference between a link and an answer - and it
          comes from today's itinerary day, never a configured destination. */}
      <Link
        href="/emergency"
        className="ot-press mt-auto flex min-h-16 items-center gap-3 rounded-[14px] bg-coral-soft px-3.5 py-3 text-coral-ink"
      >
        <span
          className="shrink-0 rounded-lg bg-coral px-2 py-1 text-sm font-extrabold tracking-[0.04em] text-on-coral"
          aria-hidden="true"
        >
          {strings.emergency.sos}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[1.0625rem] font-extrabold">
            {strings.more.menuEmergency}
            {counts?.countryCode && ` · ${countryName(counts.countryCode)}`}
          </span>
          <span className="block text-[0.8125rem] font-medium">{strings.more.emergencyMeta}</span>
        </span>
        <ChevronForwardIcon className="h-4 w-4 shrink-0" />
      </Link>
    </div>
  );
}
