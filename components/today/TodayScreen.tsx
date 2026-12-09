"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CountdownHome } from "./CountdownHome";
import { PendingApprovalsCard } from "./PendingApprovalsCard";
import { InTripNow } from "./InTripNow";
import { StepsCard } from "./StepsCard";
import { IosInstallHint } from "./IosInstallHint";
import { Banner } from "@/components/ui/Banner";
import { albumNewsTotal, useAlbumNews } from "@/components/photos/AlbumNews";
import { isEnabled } from "@/lib/flags";
import { GuestHome } from "@/components/today/GuestHome";
import { KidHome } from "@/components/today/KidHome";
import {
  BedIcon,
  BudgetIcon,
  CameraIcon,
  PinIcon,
  SunIcon,
  TicketIcon,
  RainDropIcon,
  RouteIcon,
  WeatherIcon,
} from "@/components/icons";
import { countryName } from "@/lib/data/emergency";
import { loadToday, peekToday, peekTodaySnapshot, type TodayData } from "@/lib/data/today";
import {
  loadTodayDashboard,
  peekTodayDashboard,
  type TodayDashboard,
} from "@/lib/data/todayDashboard";
import { getTodayMapSnapshotUrl, navigationUrl } from "@/lib/data/map";
import {
  describeWeather,
  getDayWeather,
  type DayWeather,
} from "@/lib/data/weather";
import { formatDate, formatMoney, formatTime, formatWeekday, todayISO } from "@/lib/format";
import { daysUntil } from "@/lib/data/readiness";
import { getActiveTrip, getNowCountry, peekActiveTrip } from "@/lib/data/trip";
import { strings } from "@/lib/strings";
import { ScreenSkeleton, Skeleton } from "@/components/ui/Skeleton";
import { minutesNow } from "@/lib/tripDay";
import { hhmm, homeClock } from "@/lib/inTrip";
import { PageHeader } from "@/components/ui/PageHeader";
import { bookedToday } from "@/lib/bookedToday";
import { useMember } from "@/lib/useMember";
import { useUnreadWall } from "@/lib/useUnreadWall";
import type { Booking, Trip } from "@/lib/types";

/** 17:00 local: from here, with nothing left on the plan, the home is "evening". */
const EVENING_FROM_MINUTES = 17 * 60;

/** Tonight's bed: the lodging booking covering today, if there is one. */
function tonightsLodging(bookings: Booking[]): Booking | null {
  return bookings.find((b) => b.type === "hotel") ?? null;
}

/* -------------------------------------------------------------------------- */
/*  Owner dashboard pieces                                                     */
/* -------------------------------------------------------------------------- */

/** A widget (Apple polish, 30/11/2026): a tinted header line with its icon,
 *  one big number, a muted line under it. Tinted fill, no border. */
function Tile({
  label,
  icon,
  tone = "brand",
  children,
}: {
  label: string;
  icon?: React.ReactNode;
  tone?: "brand" | "sky" | "sun";
  children: React.ReactNode;
}) {
  // sky is the iOS weather widget: a blue gradient under white text
  const look = {
    brand: "bg-gradient-to-b from-green-soft to-surface to-90% text-green",
    sky: "ot-sky text-white",
    sun: "bg-gradient-to-b from-sun-tint to-surface to-90% text-sun-deep",
  }[tone];
  return (
    <div className={`h-full rounded-[22px] px-4 pt-3 pb-3.5 shadow-soft ${look}`}>
      <p className="flex items-center gap-1.5 text-[0.8125rem] font-semibold [&>svg]:h-4 [&>svg]:w-4">
        {icon}
        {label}
      </p>
      <div className={`mt-1 ${tone === "sky" ? "text-white [&_*]:text-inherit" : "text-ink"}`}>{children}</div>
    </div>
  );
}

export function TodayScreen() {
  // Coming back to this tab paints what was loaded a moment ago at once and
  // refreshes behind it (perf, 24/11/2026) instead of a skeleton every time.
  const [result, setResult] = useState<{
    data: TodayData;
    fromCache: boolean;
  } | null>(() => {
    const data = peekToday();
    return data ? { data, fromCache: false } : null;
  });
  const [loading, setLoading] = useState(() => peekToday() === null);
  const [weather, setWeather] = useState<DayWeather | null>(null);
  const [mapUrl, setMapUrl] = useState<string | null>(null);
  const [dashboard, setDashboard] = useState<TodayDashboard | null>(() => peekTodayDashboard());
  // Needed only to decide which home screen this is: before departure the
  // itinerary has no day for "today" and the dashboard below has nothing to
  // show, so the countdown takes over.
  const [trip, setTrip] = useState<Trip | null>(() => peekActiveTrip());
  // Separate from `trip` because null is a real answer (no trip configured),
  // and rendering the dashboard before this settles would flash the empty card
  // for a moment before the countdown replaced it.
  const [tripChecked, setTripChecked] = useState(() => peekActiveTrip() !== null);
  // the kids' wall tile shows new messages
  const unreadWall = useUnreadWall();
  // Re-derives "next up" and the current agenda row as the day moves on.
  const [now, setNow] = useState(() => minutesNow());
  const [clock, setClock] = useState(() => new Date());
  // guests: the country the family is in today (00069), for their clock
  const [nowCountry, setNowCountry] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    let settled = false;
    let extrasFor: string | null = null;
    // weather and the mini-map follow the day's place and items; asked again
    // only when the fresh answer moved them
    const loadExtras = (data: TodayData) => {
      const day = data.day;
      const key = `${data.date}|${day?.lat ?? ""},${day?.lng ?? ""}|${data.items.map((i) => i.id).join(",")}`;
      if (key === extrasFor) return;
      extrasFor = key;
      // weather for today's location (Open-Meteo, cached)
      if (day?.lat != null && day.lng != null) {
        void getDayWeather(data.date, day.lat, day.lng).then((w) => {
          if (!cancelled) setWeather(w);
        });
      }
      // mini-map: static snapshot of today's item area, cached offline
      void getTodayMapSnapshotUrl(data.items).then((url) => {
        if (!cancelled) setMapUrl(url);
        else if (url) URL.revokeObjectURL(url);
      });
    };
    // Cache-first (Lie-Fi): today's device copy draws at once while the
    // network answers; no banner yet, since it may well be current. If the
    // network then fails, loadToday returns the same copy marked fromCache.
    // the in-memory answer (peekToday) already painted on a return to the tab;
    // a cold open takes the device copy instead
    if (!peekToday()) void peekTodaySnapshot().then((data) => {
      if (cancelled || settled || !data) return;
      setResult({ data, fromCache: false });
      setLoading(false);
      loadExtras(data);
    });
    void loadToday().then((r) => {
      if (cancelled) return;
      settled = true;
      setResult(r);
      setLoading(false);
      if (r) loadExtras(r.data);
    });
    // getActiveTrip caches and collapses in-flight calls, and loadToday above
    // asks for the same thing, so this resolves on that round trip rather than
    // costing another.
    void getActiveTrip()
      .then((t) => {
        if (!cancelled) setTrip(t);
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setTripChecked(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const tick = setInterval(() => {
      const d = new Date();
      setNow(minutesNow(d));
      setClock(d);
    }, 60_000);
    return () => clearInterval(tick);
  }, []);

  const { member, memberLoading } = useMember();
  const isGuest = member?.role === "guest";

  // Budget and photo tiles are the parents' home only. A guest's and a kid's
  // home asked for them too - seven requests their policies answer with
  // nothing (QA 15/11/2026). An enhancement: null when offline, and the rest
  // of the home renders regardless.
  const dashboardFor = memberLoading ? null : (member?.role ?? "owner");
  useEffect(() => {
    if (dashboardFor !== "owner") return;
    let cancelled = false;
    void loadTodayDashboard().then((d) => {
      if (!cancelled) setDashboard(d);
    });
    return () => {
      cancelled = true;
    };
  }, [dashboardFor]);
  const tripId = trip?.id ?? null;

  // The country changes at most once a day; a quarter-hour re-ask catches the
  // border day without a request per minute.
  useEffect(() => {
    if (!isGuest || !tripId) return;
    let alive = true;
    const ask = () =>
      void getNowCountry(tripId).then((code) => {
        if (alive) setNowCountry(code);
      });
    ask();
    const every = setInterval(ask, 15 * 60_000);
    return () => {
      alive = false;
      clearInterval(every);
    };
  }, [isGuest, tripId]);

  // "new in the album" (00087): a line on the guest home, a badge on the
  // photos door for guests and kids
  const albumNews = useAlbumNews(tripId, member?.id ?? null, isGuest || member?.role === "kid");
  const albumFresh = albumNewsTotal(albumNews);

  const data = result?.data ?? null;
  const activeItems = data?.items.filter((i) => i.status !== "cancelled") ?? [];

  // ---------- guest portal home: a note from the road (GuestHome) ----------
  if (member?.role === "guest") {
    return (
      <GuestHome
        member={member}
        tripId={tripId}
        now={clock}
        countryCode={nowCountry}
        albumFresh={albumFresh}
        unreadWall={unreadWall}
      />
    );
  }

  // ---------- kid home (SPEC 2.1): passport, what was booked today, colour (KidHome) ----------
  if (member?.role === "kid") {
    return (
      <KidHome
        member={member}
        tripId={tripId}
        data={data}
        weather={weather}
        clock={clock}
        unreadWall={unreadWall}
        albumFresh={albumFresh}
      />
    );
  }

  /* ---------- owner, before departure: the countdown ----------
     Until 03.11.2026 the itinerary has no day for "today", so the dashboard
     below renders an empty card - which is what every open of the app has
     shown for weeks. Between now and then the useful home screen is what still
     has to happen before the flight. Switches over on its own on the day the
     trip starts; no setting to forget. */
  // Below is the parents' home. While the member is still being looked up it
  // is not yet known to be a parent's - a guest's first open after approval
  // briefly had no member and showed the parents' budget card (QA 17/10).
  if (!tripChecked || (!member && memberLoading)) {
    return (
      <ScreenSkeleton variant="today" />
    );
  }

  const startsIn = trip ? daysUntil(todayISO(), trip.start_date) : null;
  if (trip && startsIn !== null && startsIn > 0) {
    return <CountdownHome trip={trip} />;
  }

  /* ---------- owner: dashboard (direction 1b) ---------- */

  const position = dashboard?.position ?? null;
  const v2 = isEnabled("todayV2");
  // Once it is evening, what matters is
  // tonight's bed, what the day cost and its photos - so on a phone those come
  // first and the finished agenda drops below (UX pass 06/11/2026). The desktop
  // grid keeps its three columns.
  const evening = now >= EVENING_FROM_MINUTES;
  const lodging = data ? tonightsLodging(data.bookings) : null;
  // No day plan by the hour on the home (Hadar 15/11/2026, as on the kids'
  // home): only what was BOOKED for today. The full plan is on the itinerary
  // screen, which works offline. A booking with an item on today's plan shows
  // that item's time and place; one without is listed by its own title.
  const booked = bookedToday(activeItems, data?.bookings ?? [], lodging);
  // Built from what actually loaded: with no snapshot there is no date to
  // format, and formatting an empty one printed "Invalid Date" into the bar.
  const dayLine = [
    data ? `${formatWeekday(data.date)} ${formatDate(data.date)}` : null,
    position
      ? strings.today.dayOf
          .replace("{n}", String(position.day))
          .replace("{total}", String(position.total))
      : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const home = homeClock(clock, now);
  const place = data?.day?.location_name
    ? `${data.day.location_name}${data.day.country_code ? `, ${countryName(data.day.country_code)}` : ""}`
    : strings.today.noPlace;

  return (
    <div className="pb-6">
      <div className="mx-auto max-w-lg px-[18px] pt-6 sm:max-w-2xl lg:max-w-none lg:px-9">
        <PageHeader
          title={strings.nav.today}
          eyebrow={data ? `${formatWeekday(data.date)} ${formatDate(data.date)}` : undefined}
          subtitle={
            // with a day, the place leads the hero card below instead
            data?.day ? undefined : (
              <span className="flex items-center gap-1.5 text-[1.0625rem] font-medium text-ink">
                <PinIcon className="h-[20px] w-[20px] shrink-0 text-green" strokeWidth={2} />
                <bdi className="truncate">{place}</bdi>
              </span>
            )
          }
          end={
            // SOS only (Hadar 06/11/2026): the capture button in the bar
            // already adds an expense in two taps from every screen
            <Link
              href="/emergency"
              aria-label={strings.emergency.title}
              className="ot-press flex h-11 min-w-16 items-center justify-center rounded-full bg-coral px-4 text-base font-extrabold tracking-[0.04em] text-on-coral"
            >
              {strings.emergency.sos}
            </Link>
          }
        />
      </div>

      <div className="mx-auto flex max-w-lg flex-col gap-3 px-[18px] pt-3 sm:max-w-2xl lg:grid lg:max-w-none lg:grid-cols-[minmax(0,1fr)_282px_282px] lg:items-start lg:gap-4 lg:px-9 lg:pt-6">
        {!loading && data?.day && (
          <>
        {/* The day's hero (Apple polish 30/11/2026): where we are, which day
            of the trip, both clocks and the trip's progress, white on
            the postcard sage (deep in both themes). First on the phone, and
            first across all three columns on a wide screen (tablet in
            landscape, QA 30/11/2026: it sat in the middle under the queue). */}
          <section className="ot-band relative overflow-hidden rounded-[26px] px-5 pt-4 pb-4 shadow-[var(--shadow-hero)] max-lg:-order-1 lg:col-span-3">
          <span aria-hidden="true" className="pointer-events-none absolute -end-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
          <p className="relative text-[0.8125rem] font-medium text-white">
            {position
              ? strings.today.dayOf.replace("{n}", String(position.day)).replace("{total}", String(position.total))
              : dayLine}
          </p>
          <p className="relative mt-0.5 flex items-center gap-1.5 text-[1.625rem] font-semibold leading-tight">
            <PinIcon className="h-[22px] w-[22px] shrink-0 text-white/90" strokeWidth={2} />
            <bdi className="min-w-0 truncate">{place}</bdi>
          </p>
          <div className="relative mt-3 flex items-baseline justify-between gap-3 text-[0.9375rem] text-white/90">
            <span>
              {strings.todayV2.localTime} <bdi className="text-[1.0625rem] font-semibold tabular-nums text-white">{hhmm(now)}</bdi>
            </span>
            {home && (
              <span>
                {strings.todayV2.israelTime} <bdi className="text-[1.0625rem] font-semibold tabular-nums text-white">{home}</bdi>
              </span>
            )}
          </div>
          {position && (
            <div
              role="progressbar"
              aria-valuemin={1}
              aria-valuemax={position.total}
              aria-valuenow={position.day}
              aria-label={dayLine}
              className="relative mt-3 h-1.5 overflow-hidden rounded-full bg-white/25"
            >
              <div className="h-full rounded-full bg-white" style={{ width: `${Math.min(100, (position.day / Math.max(1, position.total)) * 100)}%` }} />
            </div>
          )}
        </section>
          </>
        )}
        {v2 && (
          <div className="lg:col-span-3">
            <IosInstallHint />
          </div>
        )}
        {trip && (
          <div className="empty:hidden lg:col-span-3">
            <PendingApprovalsCard tripId={trip.id} />
          </div>
        )}
        {result?.fromCache && (
          <Banner tone="warning" className="lg:col-span-3">
            {strings.offline.fromCache}
            {data && ` · ${strings.today.snapshotFrom} ${formatDate(data.date)}`}
          </Banner>
        )}

        {loading ? (
          <div className="space-y-3 pt-4 lg:col-span-3" role="status" aria-busy="true" aria-label={strings.common.loading}>
            <Skeleton className="h-24 w-full rounded-card" />
            <Skeleton className="h-16 w-full rounded-card" />
            <Skeleton className="h-16 w-full rounded-card" />
          </div>
        ) : !data || !data.day ? (
          <section className="ot-surface p-8 text-center lg:col-span-3">
            {/* ink-faint, not line: the border colour all but vanished on the
                dark card (UX review 24/11/2026) */}
            <RouteIcon className="mx-auto mb-3 h-9 w-9 text-ink-faint" />
            <h2 className="mb-2 text-lg font-bold text-ink">
              {strings.today.emptyTitle}
            </h2>
            <p className="text-sm text-ink-soft">
              {data && !data.day ? strings.today.noDay : strings.today.emptyBody}
            </p>
            {/* parents only reach this branch (kids and guests return above) */}
            <Link
              href="/itinerary"
              className="mt-4 inline-flex min-h-11 items-center justify-center px-3 text-sm font-semibold text-green"
            >
              {data && !data.day ? strings.today.emptyToItinerary : strings.today.emptyAddDay}
            </Link>
          </section>
        ) : (
          <>
            {/* Three columns from lg up. Below it the column wrappers are
                display:contents, so every card is a flex item of the page and
                order-* lays out the phone screen (P1): progress, the two
                stats, tonight, then what was booked and the steps. */}

            {/* column 1: the day */}
            <div className="max-lg:contents lg:space-y-3">

              <div className="order-4 space-y-3 empty:hidden">
                {/* rain alert: >50% chance + outdoor items today (Sprint 5) */}
                {weather &&
                  weather.precipitationChance > 50 &&
                  activeItems.some((i) => i.is_outdoor) && (
                    <Banner tone="warning" icon={<RainDropIcon className="h-5 w-5" />}>
                      <span className="font-bold">
                        {strings.weather.rainAlert} ({weather.precipitationChance}%)
                      </span>
                    </Banner>
                  )}
                <InTripNow now={now} clock={clock} showClock={false} />
              </div>

              {booked.length > 0 && (
                <section className={evening ? "order-7" : "order-5"}>
                  <h2 className="ot-section">{strings.today.bookedToday}</h2>
                  <ul className="ot-group">
                    {booked.map((b) => (
                      <li key={b.key} className="ot-row min-h-[60px]">
                        <span className="ot-tile bg-cat-activity">
                          <TicketIcon strokeWidth={2.1} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <p dir="auto" className="truncate text-[1.0625rem] text-ink">
                            {b.title}
                          </p>
                          <p className="truncate text-[0.8125rem] text-muted">
                            {b.time && <bdi className="font-semibold tabular-nums text-green">{formatTime(b.time)}</bdi>}
                            {b.time && (b.place || b.code) && " · "}
                            {b.place}
                            {b.place && b.code && " · "}
                            {b.code && <bdi dir="ltr">{b.code}</bdi>}
                          </p>
                        </div>
                        {b.lat !== null && b.lng !== null && (
                          <a
                            href={navigationUrl(b.lat, b.lng)}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ot-press inline-flex min-h-9 shrink-0 items-center rounded-full bg-green-soft px-3.5 text-[0.9375rem] font-semibold text-green"
                          >
                            {strings.todayV2.navigate}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {trip && (
                <div className="order-6 empty:hidden">
                  <StepsCard tripId={trip.id} />
                </div>
              )}
            </div>

            {/* column 2: weather, spent today, tonight */}
            <div className="max-lg:contents lg:space-y-3">
              {(weather || dashboard) && (
                <div className="order-2 grid grid-cols-2 gap-2.5 lg:grid-cols-1 lg:gap-3">
                  {weather && (
                    <Tile label={strings.today.tileWeather} tone="sky" icon={<SunIcon />}>
                      <p className="flex items-center gap-2">
                        <span className="text-[2.125rem] font-semibold leading-tight tracking-tight tabular-nums text-ink" dir="ltr">
                          {weather.tempMin}-{weather.tempMax}°
                        </span>
                        <WeatherIcon code={weather.weatherCode} className="h-[22px] w-[22px] shrink-0 text-sun-deep" />
                      </p>
                      <p className="truncate text-sm text-muted">
                        {describeWeather(weather.weatherCode).label}
                        {weather.precipitationChance > 0 && (
                          <>
                            {" · "}
                            <span dir="ltr">{weather.precipitationChance}%</span>
                          </>
                        )}
                      </p>
                    </Tile>
                  )}
                  {dashboard && (
                    <Link
                      href={`/budget?day=${todayISO()}`}
                      aria-label={strings.today.spentTodayOpen}
                      className={`block rounded-[22px] ot-press ${weather ? "" : "col-span-2"}`}
                    >
                      <Tile label={strings.today.tileSpentToday} tone="brand" icon={<BudgetIcon />}>
                        <p className="text-[2.125rem] font-semibold leading-tight tracking-tight tabular-nums text-ink">
                          <bdi>{formatMoney(Math.round(dashboard.spentToday), "ILS")}</bdi>
                        </p>
                        {Math.round(dashboard.spentToday) === 0 && (
                          <p className="text-sm text-muted">{strings.today.nothingSpent}</p>
                        )}
                      </Tile>
                    </Link>
                  )}
                </div>
              )}

              <section className="order-3 ot-group ot-row min-h-16">
                <span className="ot-tile bg-cat-lodging">
                  <BedIcon strokeWidth={2.1} />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[0.8125rem] font-medium text-muted">{strings.today.tileTonight}</p>
                  {lodging ? (
                    <p dir="auto" className="truncate text-[1.0625rem] font-semibold text-ink">
                      {lodging.title}
                    </p>
                  ) : (
                    <p className="text-base text-ink-faint">{strings.today.noLodging}</p>
                  )}
                  {lodging?.confirmation_code && (
                    <p className="truncate text-sm font-medium text-muted" dir="ltr">
                      {lodging.confirmation_code}
                    </p>
                  )}
                </div>
              </section>
            </div>

            {/* column 3: memories and the map */}
            <div className="max-lg:contents lg:space-y-3">
              {dashboard && dashboard.photos.length > 0 && (
                <section className={evening ? "order-5" : "order-7"}>
                  <div className="mb-2 flex items-baseline justify-between px-0.5">
                    <h2 className="ot-title2">
                      {strings.today.photosToday.replace("{n}", String(dashboard.photos.length))}
                    </h2>
                    <Link href="/photos" className="text-[0.9375rem] font-medium text-green">
                      {strings.today.seeAll}
                    </Link>
                  </div>
                  <ul className="flex gap-2 overflow-x-auto pb-1">
                    {dashboard.photos.slice(0, 8).map((photo) => (
                      <li key={photo.id} className="shrink-0">
                        <Link href="/photos" className="block">
                          {photo.url ? (
                            // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                            <img
                              src={photo.thumbUrl ?? photo.url}
                              alt={photo.caption ?? ""}
                              className="h-[84px] w-[84px] rounded-2xl object-cover"
                            />
                          ) : (
                            <span className="grid h-[84px] w-[84px] place-items-center rounded-2xl bg-paper-deep">
                              <CameraIcon className="h-5 w-5 text-line" />
                            </span>
                          )}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {/* mini-map of today's area (static snapshot, cached offline) */}
              {mapUrl && (
                <Link href="/map" className="ot-press order-8 block overflow-hidden rounded-card shadow-soft">
                  {/* eslint-disable-next-line @next/next/no-img-element -- blob/object URL snapshot */}
                  <img src={mapUrl} alt={strings.more.menuMap} className="h-40 w-full object-cover" />
                </Link>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
