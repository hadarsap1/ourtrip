"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { loadGoogleMaps } from "@/lib/places";
import { clusterPins } from "@/lib/mapCluster";
import { strings } from "@/lib/strings";
import type { PlaceGroup } from "@/lib/photoPlaces";

/**
 * Where the photos were taken, on a small map above the sections (Hadar
 * 01/11/2026). One pin per place with how many photos it has; tapping a pin
 * jumps to that place's newest section; places that would overlap merge into
 * one bubble with their total, and tapping it zooms in. No Maps key, offline, or no place
 * with a point: the map is simply not there and the list stands on its own.
 */
export function PhotoPlacesMap<P>({
  groups,
  onPick,
}: {
  groups: PlaceGroup<P>[];
  onPick: (key: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [failed, setFailed] = useState(false);

  // one pin per place; groups come newest first, so the first seen is the newest
  const pins = useMemo(() => {
    const byPlace = new Map<string, { key: string; place: string; lat: number; lng: number; n: number }>();
    for (const g of groups) {
      if (g.lat === null || g.lng === null || !g.place) continue;
      const pin = byPlace.get(g.place);
      if (pin) pin.n += g.photos.length;
      else byPlace.set(g.place, { key: g.key, place: g.place, lat: g.lat, lng: g.lng, n: g.photos.length });
    }
    return [...byPlace.values()];
  }, [groups]);

  useEffect(() => {
    if (pins.length === 0) return;
    let cancelled = false;
    let markers: google.maps.Marker[] = [];
    let idle: google.maps.MapsEventListener | null = null;
    void (async () => {
      const google = await loadGoogleMaps();
      if (cancelled) return;
      if (!google || !containerRef.current) {
        setFailed(true);
        return;
      }
      const map = new google.maps.Map(containerRef.current, {
        center: { lat: pins[0].lat, lng: pins[0].lng },
        zoom: 9,
        mapTypeControl: false,
        streetViewControl: false,
        fullscreenControl: false,
        clickableIcons: false,
        gestureHandling: "cooperative",
      });
      const newest = pins[0];

      // places that would overlap at this zoom become one bubble with their
      // total (lib/mapCluster); redrawn whenever the zoom settles
      let drawnZoom: number | null = null;
      const draw = () => {
        const zoom = map.getZoom() ?? 9;
        if (zoom === drawnZoom) return;
        drawnZoom = zoom;
        markers.forEach((m) => m.setMap(null));
        markers = clusterPins(pins, zoom).map((c) => {
          const single = c.pins.length === 1;
          const hasNewest = c.pins.includes(newest);
          const digits = String(c.n).length;
          const marker = new google.maps.Marker({
            map,
            position: { lat: c.lat, lng: c.lng },
            title: single
              ? strings.photos.mapPin.replace("{place}", c.pins[0].place).replace("{n}", String(c.n))
              : c.pins.map((p) => p.place).join(" · "),
            label: { text: String(c.n), color: "#ffffff", fontSize: digits > 2 ? "12px" : "14px", fontWeight: "700" },
            icon: {
              path: google.maps.SymbolPath.CIRCLE,
              scale: digits > 2 ? 17 : 15,
              fillColor: hasNewest ? "#2f6b3a" : "#d92d20",
              fillOpacity: 1,
              strokeColor: "#ffffff",
              strokeWeight: 2.5,
            },
            zIndex: hasNewest ? 2 : 1,
          });
          marker.addListener("click", () => {
            if (single || zoom >= 14) {
              onPick(c.pins[0].key);
              return;
            }
            // a bubble of several places opens up to show them
            const b = new google.maps.LatLngBounds();
            c.pins.forEach((p) => b.extend({ lat: p.lat, lng: p.lng }));
            google.maps.event.addListenerOnce(map, "idle", () => {
              const z = map.getZoom() ?? zoom;
              if (z <= zoom) map.setZoom(zoom + 2);
              else if (z > 15) map.setZoom(15);
            });
            map.fitBounds(b, 48);
          });
          return marker;
        });
      };
      idle = map.addListener("idle", draw);

      if (pins.length > 1) {
        const bounds = new google.maps.LatLngBounds();
        pins.forEach((p) => bounds.extend({ lat: p.lat, lng: p.lng }));
        map.fitBounds(bounds, 32);
      }
    })();
    return () => {
      cancelled = true;
      idle?.remove();
      markers.forEach((m) => m.setMap(null));
    };
  }, [pins, onPick]);

  if (pins.length === 0 || failed) return null;
  return (
    <div
      ref={containerRef}
      role="region"
      aria-label={strings.photos.mapLabel}
      className="h-[200px] w-full overflow-hidden rounded-[26px] border border-line bg-green-soft"
    />
  );
}
