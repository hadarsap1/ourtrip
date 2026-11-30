"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ChevronForwardIcon, PinIcon } from "@/components/icons";
import { LoadFailed } from "@/components/LoadFailed";
import { PageHeader } from "@/components/ui/PageHeader";
import { Skeleton } from "@/components/ui/Skeleton";
import { flagEmoji } from "@/lib/countries";
import { countryName } from "@/lib/data/emergency";
import { listGuestPhotosWithAlbums, type GuestPhoto } from "@/lib/data/guests";
import { listStoryPlaces } from "@/lib/data/stories";
import { getActiveTrip, listVisitedDays } from "@/lib/data/trip";
import { formatShortDate } from "@/lib/format";
import { clusterPins } from "@/lib/mapCluster";
import { loadGoogleMaps } from "@/lib/places";
import { strings } from "@/lib/strings";
import { photosOfStop, visitedStops, visitedSummary, type VisitedStop } from "@/lib/visited";

const t = strings.visited;

/**
 * "Where we've been" for the guests (decision 84): the trip so far as a
 * journey - the numbers, a small map of only the places already lived with
 * the line between them, and the stops newest first, each with its dates and
 * a strip of its shared photos; a stop opens its photos. The places come from
 * trip_visited_places (00116: past days' place and point, nothing ahead); the
 * photos are the guest's own approved+shared ones (guest-photos, rule 3).
 */
export function VisitedScreen() {
  const [stops, setStops] = useState<VisitedStop[] | null>(null);
  const [photos, setPhotos] = useState<GuestPhoto[]>([]);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async () => {
    setFailed(false);
    const trip = await getActiveTrip().catch(() => null);
    if (!trip) {
      setFailed(true);
      return;
    }
    const [days, p, places] = await Promise.all([
      listVisitedDays(trip.id),
      listGuestPhotosWithAlbums().catch(() => null),
      listStoryPlaces(trip.id).catch(() => []),
    ]);
    setStops(visitedStops(days, places, countryName));
    setPhotos(p?.photos ?? []);
  }, []);

  useEffect(() => {
    // the first load; a retry comes from the button
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const summary = stops ? visitedSummary(stops) : null;
  const newestFirst = useMemo(() => (stops ? [...stops].reverse() : []), [stops]);
  const current = newestFirst.find((s) => !s.transit) ?? null;

  return (
    <div className="mx-auto max-w-lg space-y-4 px-[18px] pt-6 pb-6">
      <PageHeader title={t.title} subtitle={t.subtitle} />

      {failed ? (
        <LoadFailed onRetry={load} />
      ) : stops === null ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label={strings.common.loading}>
          <Skeleton className="h-28 w-full rounded-[26px]" />
          <Skeleton className="h-56 w-full rounded-[20px]" />
          <Skeleton className="h-40 w-full rounded-[14px]" />
        </div>
      ) : stops.length === 0 ? (
        <p className="ot-surface p-6 text-center text-[0.9375rem] text-muted">{t.empty}</p>
      ) : (
        <>
          {/* the journey so far, on the postcard sage */}
          <section className="ot-band relative overflow-hidden rounded-[26px] px-5 pt-4 pb-4 shadow-[var(--shadow-hero)]">
            <span aria-hidden="true" className="pointer-events-none absolute -end-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
            <p className="relative text-[0.8125rem] font-medium text-white">
              {(summary!.countries === 1 ? t.statsOneCountry : t.stats)
                .replace("{countries}", String(summary!.countries))
                .replace("{places}", String(summary!.places))
                .replace("{days}", String(summary!.days))}
            </p>
            {current && (
              <>
                {/* the label on its own line, so a long place name gets the width */}
                <p className="relative mt-2 flex items-center gap-1 text-[0.9375rem] font-medium text-white/85">
                  <PinIcon className="h-4 w-4 shrink-0" strokeWidth={2} />
                  {t.hereNow}
                </p>
                <p className="relative text-[1.625rem] font-bold leading-tight">
                  <bdi className="line-clamp-2 break-words">{stopName(current)}</bdi>
                </p>
              </>
            )}
          </section>

          <StopsMap stops={stops} />

          <section>
            <ul className="ot-group">
              {newestFirst.map((stop) => {
                const shots = photosOfStop(stop, photos);
                return (
                  <li key={stop.key}>
                    <Link
                      href={`/photos?from=${stop.from}&to=${stop.to}`}
                      className="ot-row items-start py-3"
                      aria-label={`${stopName(stop)} · ${t.seePhotos}`}
                    >
                      {stop.transit ? (
                        // a travel day: no number, it is not a place on the map
                        <span aria-hidden="true" className="mt-0.5 grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full border-2 border-dashed border-line text-[0.875rem] text-muted">
                          ···
                        </span>
                      ) : (
                        <span
                          className={`mt-0.5 grid h-[30px] w-[30px] shrink-0 place-items-center rounded-full text-[0.875rem] font-bold tabular-nums ${
                            stop === current ? "bg-coral text-on-coral" : "bg-green text-on-green"
                          }`}
                        >
                          {stop.n}
                        </span>
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="flex items-center gap-1.5 text-[1.0625rem] font-semibold text-ink">
                          <bdi className="truncate">{stopName(stop)}</bdi>
                          {stop.countryCode && <span aria-hidden="true">{flagEmoji(stop.countryCode)}</span>}
                        </span>
                        <span className="block text-[0.8125rem] text-muted">
                          <span dir="ltr">
                            {stop.from === stop.to
                              ? formatShortDate(stop.from)
                              : `${formatShortDate(stop.from)} - ${formatShortDate(stop.to)}`}
                          </span>
                          {" · "}
                          {stop.days === 1 ? t.oneDay : t.nights.replace("{n}", String(stop.days))}
                          {shots.length > 0 && (
                            <>
                              {" · "}
                              {shots.length === 1 ? t.onePhoto : t.photos.replace("{n}", String(shots.length))}
                            </>
                          )}
                        </span>
                        {shots.length > 0 && (
                          <span className="mt-2 grid grid-cols-4 gap-1.5">
                            {shots.slice(0, 4).map((p) =>
                              p.url ? (
                                // eslint-disable-next-line @next/next/no-img-element -- signed URL
                                <img
                                  key={p.id}
                                  src={p.thumbUrl ?? p.url}
                                  alt=""
                                  loading="lazy"
                                  className="aspect-square w-full rounded-[10px] bg-green-soft object-cover"
                                />
                              ) : null
                            )}
                          </span>
                        )}
                      </span>
                      <ChevronForwardIcon className="mt-2 h-4 w-4 shrink-0 text-ink-faint" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
    </div>
  );
}

function stopName(stop: VisitedStop): string {
  if (stop.transit) return stop.place ? t.transitTo.replace("{place}", stop.place) : t.transit;
  return stop.place ?? (stop.countryCode ? countryName(stop.countryCode) : "");
}

/**
 * Only the places already lived, numbered in trip order and joined by the
 * route line; the current one red. Stops that would overlap merge into one
 * bubble with their range, and tapping it zooms in. No Maps key, offline, or no point at all:
 * the map is not there and the list stands on its own.
 */
function StopsMap({ stops }: { stops: VisitedStop[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);
  const points = useMemo(
    () =>
      stops.filter(
        (s): s is VisitedStop & { lat: number; lng: number } => !s.transit && s.lat !== null && s.lng !== null
      ),
    [stops]
  );

  useEffect(() => {
    if (points.length === 0) return;
    let cancelled = false;
    const drawn: google.maps.Polyline[] = [];
    const listeners: google.maps.MapsEventListener[] = [];
    const cleanups: (() => void)[] = [];
    void (async () => {
      const g = await loadGoogleMaps();
      if (cancelled) return;
      if (!g || !ref.current) {
        setFailed(true);
        return;
      }
      const map = new g.maps.Map(ref.current, {
        center: { lat: points[0].lat, lng: points[0].lng },
        zoom: 6,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "cooperative",
      });
      drawn.push(
        new g.maps.Polyline({
          map,
          path: points.map((p) => ({ lat: p.lat, lng: p.lng })),
          strokeColor: "#2f6b3a",
          strokeOpacity: 0.85,
          strokeWeight: 3,
        })
      );
      const last = points[points.length - 1];
      // newest first, so the stop we're at leads its bubble
      const pins = [...points].reverse().map((s) => ({ lat: s.lat, lng: s.lng, n: 1, stop: s }));

      // stops that would overlap at this zoom become one bubble naming their
      // range ("1-10"); tapping it zooms in (lib/mapCluster)
      let markers: google.maps.Marker[] = [];
      let drawnZoom: number | null = null;
      const draw = () => {
        const zoom = map.getZoom() ?? 6;
        if (zoom === drawnZoom) return;
        drawnZoom = zoom;
        markers.forEach((m) => m.setMap(null));
        markers = clusterPins(pins, zoom, 30).map((c) => {
          const nums = c.pins.map((p) => p.stop.n);
          const lo = Math.min(...nums);
          const hi = Math.max(...nums);
          const single = c.pins.length === 1;
          const isNow = c.pins.some((p) => p.stop === last);
          const text = single ? String(lo) : `${lo}-${hi}`;
          const marker = new g.maps.Marker({
            map,
            position: { lat: c.lat, lng: c.lng },
            title: c.pins.map((p) => stopName(p.stop)).join(" · "),
            label: { text, color: "#ffffff", fontSize: text.length > 3 ? "11px" : "12px", fontWeight: "700" },
            icon: {
              path: g.maps.SymbolPath.CIRCLE,
              scale: text.length > 3 ? 15 : text.length > 1 ? 13 : 11,
              fillColor: isNow ? "#d92d20" : "#2f6b3a",
              fillOpacity: 1,
              strokeColor: "#ffffff",
              strokeWeight: 2,
            },
            zIndex: isNow ? 10 : 1,
          });
          if (!single) {
            marker.addListener("click", () => {
              const b = new g.maps.LatLngBounds();
              c.pins.forEach((p) => b.extend({ lat: p.lat, lng: p.lng }));
              g.maps.event.addListenerOnce(map, "idle", () => {
                const z = map.getZoom() ?? zoom;
                if (z <= zoom) map.setZoom(zoom + 2);
                else if (z > 15) map.setZoom(15);
              });
              map.fitBounds(b, 40);
            });
          }
          return marker;
        });
      };
      listeners.push(map.addListener("idle", draw));
      cleanups.push(() => markers.forEach((m) => m.setMap(null)));

      if (points.length > 1) {
        const bounds = new g.maps.LatLngBounds();
        points.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
        map.fitBounds(bounds, 36);
      } else map.setZoom(9);
    })();
    return () => {
      cancelled = true;
      for (const d of drawn) d.setMap(null);
      listeners.forEach((l) => l.remove());
      cleanups.forEach((f) => f());
    };
  }, [points]);

  if (points.length === 0 || failed) return null;
  return (
    <div
      ref={ref}
      role="img"
      aria-label={strings.visited.mapLabel}
      className="h-56 w-full overflow-hidden rounded-[20px] bg-surface-2 shadow-soft"
    />
  );
}
