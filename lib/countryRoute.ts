// The trip as an ordered list of countries, edited the way it is said out loud:
// "Cambodia 28, Thailand 31, Vietnam 30, Philippines 18".
//
// WHY. The itinerary screen could split one country's block into towns and add
// or remove a night at the end of a block, but nothing could change WHICH
// country a block of dates belongs to, or the order of the countries. Moving
// Thailand after Cambodia meant editing dozens of days by hand (06/12/2026).
//
// HOW. Only days from `fromDate` (today) on are editable - the past already
// happened. The editable days are a fixed number, so the countries share them:
// the route is valid only when the counts add up to exactly that number. That
// one rule means no gaps, no overlaps, and nothing after the window (dates the
// family has booked, like Japan) moves.
//
// A day keeps its town label when it stays inside its own block - so a
// country already split into towns keeps that split where its dates did not
// change. A day that lands in a different block takes the block's label and
// loses its coordinate (it is no longer where that coordinate was).

import { findCountry } from "@/lib/countries";
import { labelKey } from "@/lib/labels";
import type { ItineraryDay } from "@/lib/types";

export type CountryBlock = {
  /** Stable while editing. Original blocks: "<code>@<first date>"; new: "new-N". */
  key: string;
  countryCode: string | null;
  /** The label days take when they move into this block. */
  label: string;
  days: number;
};

export type CountryRoute = {
  /** The editable days, in date order. */
  window: ItineraryDay[];
  blocks: CountryBlock[];
};

/** A country's Hebrew name, or the code when the engine has no names. */
export function countryLabel(code: string | null): string {
  if (!code) return "";
  return findCountry(code)?.he ?? code;
}

/**
 * The trip from `fromDate` on as consecutive runs of one country.
 *
 * Breaks on country only, not on town: "Phnom Penh, then Cambodia" is one
 * Cambodia. A block whose days all share one unpinned label keeps that label
 * (a region the family chose, like "וייטנאם - דרום ומרכז"); a block of several
 * towns, or of one pinned town, is labelled with the country's name.
 */
export function countryRoute(days: ItineraryDay[], fromDate: string): CountryRoute {
  const window = days
    .filter((d) => d.date >= fromDate)
    .sort((a, b) => a.date.localeCompare(b.date));

  const runs: { code: string | null; from: string; labels: Set<string>; located: boolean; n: number }[] = [];
  for (const day of window) {
    const last = runs[runs.length - 1];
    if (last && last.code === day.country_code) {
      last.n += 1;
      last.labels.add(day.location_name ?? "");
      last.located ||= day.lat != null && day.lng != null;
      continue;
    }
    runs.push({
      code: day.country_code,
      from: day.date,
      labels: new Set([day.location_name ?? ""]),
      located: day.lat != null && day.lng != null,
      n: 1,
    });
  }

  return {
    window,
    blocks: runs.map((r) => {
      // A pinned label is a town ("Phnom Penh"): days moved in from another
      // block were not there, so they get the country instead.
      const only = r.labels.size === 1 && !r.located ? [...r.labels][0] : "";
      return {
        key: `${r.code ?? "-"}@${r.from}`,
        countryCode: r.code,
        label: only.trim() !== "" ? only : countryLabel(r.code),
        days: r.n,
      };
    }),
  };
}

/**
 * Whether a block's label says nothing beyond its country - "פיליפינים" under
 * "הפיליפינים" is the same word twice (iPhone, 06/12/2026). Ignores the
 * leading ה, spacing and apostrophes.
 */
export function labelIsCountry(label: string, code: string | null): boolean {
  const norm = (x: string) => labelKey(x).replace(/^ה/, "");
  return norm(label) === norm(countryLabel(code));
}

/**
 * What a label adds to its country: "וייטנאם - דרום ומרכז" under "וייטנאם"
 * shows as "דרום ומרכז". Empty when it adds nothing.
 */
export function labelBeyondCountry(label: string, code: string | null): string {
  if (labelIsCountry(label, code)) return "";
  const name = countryLabel(code);
  for (const prefix of [name, name.replace(/^ה/, "")]) {
    if (prefix && label.startsWith(prefix)) {
      const rest = label.slice(prefix.length).replace(/^[\s\-–:,]+/, "").trim();
      if (rest !== "") return rest;
    }
  }
  return label;
}

export function totalBlockDays(blocks: CountryBlock[]): number {
  return blocks.reduce((sum, b) => sum + Math.max(0, Math.floor(b.days)), 0);
}

export type CountryChange = {
  day: ItineraryDay;
  countryCode: string | null;
  label: string;
};

/**
 * The days whose country or label must change for the edited route.
 *
 * Returns null while the counts do not add up to the window - a route that
 * would leave days unassigned or run past the window is not applied at all.
 */
export function planCountryRoute(route: CountryRoute, edited: CountryBlock[]): CountryChange[] | null {
  if (totalBlockDays(edited) !== route.window.length) return null;

  // Which original block each date belonged to.
  const originalKey = new Map<string, string>();
  let cursor = 0;
  for (const block of route.blocks) {
    for (let i = 0; i < block.days; i++, cursor++) {
      originalKey.set(route.window[cursor].date, block.key);
    }
  }

  const changes: CountryChange[] = [];
  cursor = 0;
  for (const block of edited) {
    const n = Math.max(0, Math.floor(block.days));
    for (let i = 0; i < n; i++, cursor++) {
      const day = route.window[cursor];
      if (originalKey.get(day.date) === block.key) continue;
      if (day.country_code === block.countryCode && day.location_name === block.label) continue;
      changes.push({ day, countryCode: block.countryCode, label: block.label });
    }
  }
  return changes;
}

/** First and last date each edited block would cover, for the list. */
export function blockRanges(route: CountryRoute, edited: CountryBlock[]): Map<string, { from: string; to: string }> {
  const out = new Map<string, { from: string; to: string }>();
  let cursor = 0;
  for (const block of edited) {
    const n = Math.max(0, Math.floor(block.days));
    const first = route.window[cursor];
    const last = route.window[Math.min(cursor + n, route.window.length) - 1];
    if (n > 0 && first && last) out.set(block.key, { from: first.date, to: last.date });
    cursor += n;
  }
  return out;
}

// ---- editing by dates -------------------------------------------------------
//
// The family thinks "Thailand until 02/02", not "Thailand 31 days". Every edit
// below moves ONE border between two neighbours, so the total never changes
// and there is never a gap or an overlap - the neighbour grows or shrinks.

/** Index in the window of each block's first day. */
export function blockStarts(blocks: CountryBlock[]): number[] {
  const out: number[] = [];
  let cursor = 0;
  for (const b of blocks) {
    out.push(cursor);
    cursor += b.days;
  }
  return out;
}

/** Two neighbouring blocks of one country become one (the first keeps its key). */
function mergeNeighbours(blocks: CountryBlock[]): CountryBlock[] {
  const out: CountryBlock[] = [];
  for (const b of blocks) {
    const last = out[out.length - 1];
    if (last && last.countryCode === b.countryCode) {
      out[out.length - 1] = { ...last, days: last.days + b.days };
    } else {
      out.push(b);
    }
  }
  return out;
}

/**
 * Block `index` now ends on window day `lastIndex`; the next block starts the
 * day after. Clamped so both keep at least one day. The last block's end is
 * the end of the window and cannot move.
 */
export function setBlockEnd(blocks: CountryBlock[], index: number, lastIndex: number): CountryBlock[] {
  if (index < 0 || index >= blocks.length - 1) return blocks;
  const start = blockStarts(blocks)[index];
  const pair = blocks[index].days + blocks[index + 1].days;
  const days = Math.min(Math.max(lastIndex - start + 1, 1), pair - 1);
  return blocks.map((b, i) =>
    i === index ? { ...b, days } : i === index + 1 ? { ...b, days: pair - days } : b
  );
}

/** Block `index` now starts on window day `firstIndex` - the previous block's end moves. */
export function setBlockStart(blocks: CountryBlock[], index: number, firstIndex: number): CountryBlock[] {
  if (index <= 0) return blocks;
  return setBlockEnd(blocks, index - 1, firstIndex - 1);
}

/** Removes a block; its days go to the block before it (or after, for the first). */
export function removeBlock(blocks: CountryBlock[], index: number): CountryBlock[] {
  if (blocks.length <= 1 || index < 0 || index >= blocks.length) return blocks;
  const heir = index === 0 ? 1 : index - 1;
  const next = blocks
    .map((b, i) => (i === heir ? { ...b, days: b.days + blocks[index].days } : b))
    .filter((_, i) => i !== index);
  return mergeNeighbours(next);
}

/** Swaps a block with its neighbour; each keeps its number of days. */
export function swapBlock(blocks: CountryBlock[], index: number, delta: -1 | 1): CountryBlock[] {
  const target = index + delta;
  if (target < 0 || target >= blocks.length) return blocks;
  const next = [...blocks];
  [next[index], next[target]] = [next[target], next[index]];
  return mergeNeighbours(next);
}

/**
 * A new country after block `index`, taking the second half of its days.
 * Null when the block has a single day - there is nothing to split.
 */
export function insertAfter(
  blocks: CountryBlock[],
  index: number,
  countryCode: string,
  key: string
): CountryBlock[] | null {
  const host = blocks[index];
  if (!host || host.days < 2) return null;
  const taken = Math.floor(host.days / 2);
  const fresh: CountryBlock = { key, countryCode, label: countryLabel(countryCode), days: taken };
  return [
    ...blocks.slice(0, index),
    { ...host, days: host.days - taken },
    fresh,
    ...blocks.slice(index + 1),
  ];
}
