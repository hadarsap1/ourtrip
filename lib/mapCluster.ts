/**
 * Merges map pins that would overlap on screen at a given zoom (Hadar
 * 30/11/2026: on the photos map, nearby places stacked into one unreadable
 * pile). Greedy, in Web Mercator pixels: each pin joins the first cluster
 * whose first pin is within `radiusPx`, otherwise it starts one. Order is
 * kept, so the first pin (the newest place) leads its cluster.
 */
export type ClusterPin = { lat: number; lng: number; n: number };

export type Cluster<T extends ClusterPin> = {
  pins: T[];
  lat: number;
  lng: number;
  n: number;
};

function toPixels(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const scale = 256 * 2 ** zoom;
  const s = Math.min(Math.max(Math.sin((lat * Math.PI) / 180), -0.9999), 0.9999);
  return {
    x: ((lng + 180) / 360) * scale,
    y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * scale,
  };
}

export function clusterPins<T extends ClusterPin>(pins: T[], zoom: number, radiusPx = 46): Cluster<T>[] {
  const out: (Cluster<T> & { x: number; y: number })[] = [];
  for (const pin of pins) {
    const p = toPixels(pin.lat, pin.lng, zoom);
    const near = out.find((c) => Math.hypot(c.x - p.x, c.y - p.y) < radiusPx);
    if (near) {
      near.pins.push(pin);
      near.n += pin.n;
    } else {
      out.push({ pins: [pin], lat: pin.lat, lng: pin.lng, n: pin.n, x: p.x, y: p.y });
    }
  }
  // the bubble sits at the middle of its places
  return out.map(({ pins: ps, n }) => ({
    pins: ps,
    n,
    lat: ps.reduce((a, q) => a + q.lat, 0) / ps.length,
    lng: ps.reduce((a, q) => a + q.lng, 0) / ps.length,
  }));
}
