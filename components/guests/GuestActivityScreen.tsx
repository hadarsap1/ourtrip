"use client";

import { useCallback, useEffect, useState } from "react";
import { Sheet } from "@/components/Sheet";
import { SegmentedControl } from "@/components/SegmentedControl";
import { LoadFailed } from "@/components/LoadFailed";
import { ScreenSkeleton } from "@/components/ui/Skeleton";
import { EyeIcon, HeartIcon, MessagesIcon, PersonIcon, PhotosIcon, PlayIcon } from "@/components/icons";
import { getActiveTrip } from "@/lib/data/trip";
import { loadGuestActivity } from "@/lib/data/guestActivity";
import {
  VISITS_COUNTED_FROM,
  eventLine,
  isQuiet,
  lastSeen,
  summarize,
  when,
  type ActivityEvent,
  type ActivityKind,
  type GuestActivity,
  type GuestRow,
} from "@/lib/guestActivity";
import { formatDate } from "@/lib/format";
import { useMember } from "@/lib/useMember";
import { strings } from "@/lib/strings";

const s = strings.guestActivity;
type Tab = "guests" | "feed";

const ICONS: Record<ActivityKind, typeof EyeIcon> = {
  visit: PersonIcon,
  view_post: EyeIcon,
  view_photo: PhotosIcon,
  listen: PlayIcon,
  like: HeartIcon,
  comment: MessagesIcon,
  message: MessagesIcon,
};

/**
 * Parents only (00118): which guests came in, when, and what they did - a
 * summary, a list by guest (a tap opens that guest's own timeline) and the
 * latest events of everyone. guest_activity() returns null to anyone but a
 * parent of the trip, and /guests is a parents' route (RoleGate). Online
 * only: offline, the load fails and LoadFailed says so and retries when the
 * network is back.
 */
export function GuestActivityScreen() {
  const { member } = useMember();
  const [tripId, setTripId] = useState<string | null>(null);
  const [data, setData] = useState<GuestActivity | null>(null);
  const [failed, setFailed] = useState(false);
  const [tab, setTab] = useState<Tab>("guests");
  const [quietOnly, setQuietOnly] = useState(false);
  const [open, setOpen] = useState<GuestRow | null>(null);
  const [now, setNow] = useState(() => Date.now());

  const load = useCallback(async () => {
    try {
      const trip = await getActiveTrip();
      if (!trip) throw new Error("no trip");
      setTripId(trip.id);
      const d = await loadGuestActivity(trip.id);
      setData(d);
      setNow(Date.now());
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, []);

  useEffect(() => {
    if (member?.role !== "owner") return;
    void (async () => {
      await load();
    })();
  }, [member?.role, load]);

  if (failed && !data) return <LoadFailed onRetry={load} />;
  if (!data) return <ScreenSkeleton variant="cards" />;

  const sum = summarize(data.guests, now);
  const list = quietOnly ? data.guests.filter((g) => isQuiet(g, now)) : data.guests;

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pt-4 pb-8">
      <div className="space-y-1">
        <h1 className="ot-title">{s.title}</h1>
        <p className="text-sm text-ink-soft">{s.intro}</p>
        <p className="text-xs text-ink-soft">{s.countedFrom.replace("{date}", formatDate(VISITS_COUNTED_FROM))}</p>
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <Tile label={s.tileGuests} value={sum.total} sub={s.tileGuestsSub.replace("{n}", String(sum.signedIn))} />
        <Tile label={s.tileWeek} value={sum.inThisWeek} sub={s.tileWeekSub.replace("{n}", String(sum.total))} />
        <button
          type="button"
          aria-pressed={quietOnly}
          onClick={() => {
            setQuietOnly((q) => !q);
            setTab("guests");
          }}
          className={`rounded-2xl px-3 py-2.5 text-start shadow-soft ot-press ${quietOnly ? "bg-sea text-on-sea" : "bg-surface"}`}
        >
          <p className={`text-xs font-bold ${quietOnly ? "" : "text-ink-soft"}`}>{s.tileQuiet}</p>
          <p className={`mt-0.5 text-[1.375rem] font-extrabold leading-7 tabular-nums ${quietOnly ? "" : "text-ink"}`}>{sum.quiet}</p>
          <p className={`text-xs ${quietOnly ? "" : "text-ink-soft"}`}>{quietOnly ? s.tileQuietOn : s.tileQuietSub}</p>
        </button>
      </div>

      <SegmentedControl
        ariaLabel={s.tabsLabel}
        options={[
          { value: "guests", label: s.tabGuests },
          { value: "feed", label: s.tabFeed },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "guests" ? (
        list.length === 0 ? (
          <Empty text={quietOnly ? s.emptyQuiet : s.emptyGuests} />
        ) : (
          <ul className="space-y-2">
            {list.map((g, i) => (
              <li key={g.memberId ?? `invite-${i}`}>
                <GuestCard guest={g} now={now} onOpen={g.memberId ? () => setOpen(g) : undefined} />
              </li>
            ))}
          </ul>
        )
      ) : data.events.length === 0 ? (
        <Empty text={s.emptyFeed} />
      ) : (
        <EventList events={data.events} now={now} withNames />
      )}

      <GuestSheet guest={open} tripId={tripId} now={now} onClose={() => setOpen(null)} />
    </div>
  );
}

function Tile({ label, value, sub }: { label: string; value: number; sub: string }) {
  return (
    <div className="rounded-2xl bg-surface px-3 py-2.5 shadow-soft">
      <p className="text-xs font-bold text-ink-soft">{label}</p>
      <p className="mt-0.5 text-[1.375rem] font-extrabold leading-7 tabular-nums text-ink">{value}</p>
      <p className="text-xs text-ink-soft">{sub}</p>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed border-line bg-surface p-8 text-center text-sm text-ink-soft">{text}</p>;
}

function counts(g: GuestRow): string[] {
  return [
    [g.visits, s.visits],
    [g.views, s.views],
    [g.listens, s.listens],
    [g.likes, s.likes],
    [g.comments, s.comments],
    [g.messages, s.messages],
  ]
    .filter(([n]) => (n as number) > 0)
    .map(([n, label]) => (label as string).replace("{n}", String(n)));
}

function GuestCard({ guest: g, now, onOpen }: { guest: GuestRow; now: number; onOpen?: () => void }) {
  const seen = lastSeen(g);
  const status = !g.memberId ? s.notSignedIn : seen ? s.lastSeen.replace("{when}", when(seen, now)) : s.neverIn;
  const done = counts(g);
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate font-bold text-ink">{g.name}</span>
        {g.isFriend && <span className="shrink-0 rounded-full bg-paper-deep px-2 py-0.5 text-xs text-ink-soft">{s.friend}</span>}
        {isQuiet(g, now) && <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-line" />}
      </div>
      <p className="mt-0.5 text-sm text-ink-soft">{status}</p>
      {g.memberId && <p className="mt-1 text-xs text-ink-soft">{done.length > 0 ? done.join(" · ") : s.nothingDone}</p>}
      {g.labels.length > 0 && <p className="mt-1 truncate text-xs text-ink-soft">{g.labels.join(", ")}</p>}
    </>
  );
  const cls = "block w-full rounded-2xl bg-surface px-3.5 py-3 text-start shadow-soft";
  return onOpen ? (
    <button type="button" onClick={onOpen} className={`${cls} ot-press`}>
      {body}
    </button>
  ) : (
    <div className={cls}>{body}</div>
  );
}

function EventList({ events, now, withNames }: { events: ActivityEvent[]; now: number; withNames?: boolean }) {
  return (
    <ul className="divide-y divide-line rounded-2xl bg-surface shadow-soft">
      {events.map((e, i) => {
        const Icon = ICONS[e.kind];
        return (
          <li key={`${e.kind}-${e.memberId}-${e.at}-${i}`} className="flex gap-3 px-3.5 py-2.5">
            <Icon className="mt-0.5 h-4 w-4 shrink-0 text-ink-soft" />
            <div className="min-w-0 flex-1">
              <p className="text-sm text-ink">
                {withNames && <span className="font-bold">{e.name} </span>}
                {eventLine(e)}
              </p>
              {e.text && <p className="mt-0.5 line-clamp-2 text-xs text-ink-soft">{e.text}</p>}
              <p className="mt-0.5 text-xs text-ink-soft">{when(e.at, now)}</p>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function GuestSheet({
  guest,
  tripId,
  now,
  onClose,
}: {
  guest: GuestRow | null;
  tripId: string | null;
  now: number;
  onClose: () => void;
}) {
  const [events, setEvents] = useState<{ id: string; list: ActivityEvent[] } | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const memberId = guest?.memberId ?? null;

  useEffect(() => {
    if (!memberId || !tripId) return;
    let alive = true;
    loadGuestActivity(tripId, memberId)
      .then((d) => alive && setEvents({ id: memberId, list: d.events }))
      .catch(() => alive && setFailed(memberId));
    return () => {
      alive = false;
    };
  }, [memberId, tripId]);

  const mine = events && events.id === memberId ? events.list : null;
  return (
    <Sheet open={!!guest} onClose={onClose} title={s.guestFeedTitle.replace("{name}", guest?.name ?? "")}>
      {failed === memberId && !mine ? (
        <p className="py-6 text-center text-sm text-ink-soft">{s.loadFailed}</p>
      ) : !mine ? (
        <p className="py-6 text-center text-sm text-ink-soft">{strings.common.loading}</p>
      ) : mine.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-soft">{s.emptyFeed}</p>
      ) : (
        <EventList events={mine} now={now} />
      )}
    </Sheet>
  );
}
