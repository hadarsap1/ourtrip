import { describe, expect, it } from "vitest";
import { clusterPins } from "./mapCluster";

const hanoi = { id: "hanoi", lat: 21.03, lng: 105.85, n: 28 };
const mocSon = { id: "moc", lat: 20.9, lng: 105.6, n: 5 };
const hcmc = { id: "hcmc", lat: 10.82, lng: 106.63, n: 11 };

describe("clusterPins", () => {
  it("merges places that overlap at a country zoom and sums their photos", () => {
    const c = clusterPins([hanoi, mocSon, hcmc], 4);
    expect(c).toHaveLength(2);
    expect(c[0].pins.map((p) => p.id)).toEqual(["hanoi", "moc"]);
    expect(c[0].n).toBe(33);
    expect(c[1].n).toBe(11);
  });

  it("keeps them apart once zoomed in", () => {
    expect(clusterPins([hanoi, mocSon, hcmc], 10)).toHaveLength(3);
  });

  it("keeps the input order, so the newest place leads", () => {
    const c = clusterPins([hcmc, hanoi, mocSon], 4);
    expect(c[0].pins[0].id).toBe("hcmc");
  });

  it("places a bubble between its places", () => {
    const [c] = clusterPins([hanoi, mocSon], 3);
    expect(c.lat).toBeCloseTo((21.03 + 20.9) / 2);
  });
});
