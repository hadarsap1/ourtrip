import { describe, expect, it } from "vitest";
import { eventLine, isQuiet, lastSeen, parseGuestActivity, summarize, when, type GuestRow } from "@/lib/guestActivity";

const NOW = new Date("2026-12-02T15:00:00").getTime();
const DAY = 86_400_000;
const iso = (msAgo: number) => new Date(NOW - msAgo).toISOString();

function guest(over: Partial<GuestRow> = {}): GuestRow {
  return {
    memberId: "m1",
    name: "דנה",
    labels: [],
    isFriend: false,
    invitedAt: iso(30 * DAY),
    lastVisitAt: null,
    visits: 0,
    visits7d: 0,
    views: 0,
    listens: 0,
    likes: 0,
    comments: 0,
    messages: 0,
    lastActionAt: null,
    ...over,
  };
}

describe("parseGuestActivity", () => {
  it("narrows the function's answer", () => {
    const d = parseGuestActivity({
      guests: [{ member_id: "m1", name: "דנה", labels: ["משפחה", 3], is_friend: true, visits: 4, visits_7d: 2, last_visit_at: iso(0) }],
      events: [
        { member_id: "m1", name: "דנה", kind: "listen", at: iso(0), title: "פרק 1", seconds: 90 },
        { member_id: "m1", kind: "hack", at: iso(0) },
        { kind: "visit", at: iso(0) },
      ],
    });
    expect(d.guests[0]).toMatchObject({ memberId: "m1", labels: ["משפחה"], isFriend: true, visits: 4, visits7d: 2, likes: 0 });
    expect(d.events).toHaveLength(1);
    expect(d.events[0]).toMatchObject({ kind: "listen", seconds: 90 });
  });

  it("reads null and garbage as nothing", () => {
    expect(parseGuestActivity(null)).toEqual({ guests: [], events: [] });
    expect(parseGuestActivity({ guests: "x", events: 5 })).toEqual({ guests: [], events: [] });
  });
});

describe("last seen and quiet", () => {
  it("takes the later of the last visit and the last action", () => {
    expect(lastSeen(guest({ lastVisitAt: iso(3 * DAY), lastActionAt: iso(DAY) }))).toBe(iso(DAY));
    expect(lastSeen(guest({ lastVisitAt: iso(DAY), lastActionAt: null }))).toBe(iso(DAY));
    expect(lastSeen(guest())).toBeNull();
  });

  it("is quiet after 14 days or when never seen", () => {
    expect(isQuiet(guest({ lastVisitAt: iso(13 * DAY) }), NOW)).toBe(false);
    expect(isQuiet(guest({ lastVisitAt: iso(15 * DAY) }), NOW)).toBe(true);
    expect(isQuiet(guest({ memberId: null }), NOW)).toBe(true);
  });

  it("summarizes the tiles", () => {
    const sum = summarize(
      [guest({ visits7d: 2, lastVisitAt: iso(DAY) }), guest({ lastVisitAt: iso(20 * DAY) }), guest({ memberId: null })],
      NOW
    );
    expect(sum).toEqual({ total: 3, signedIn: 2, inThisWeek: 1, quiet: 2 });
  });
});

describe("when", () => {
  it("says it in words for the last hour, today and yesterday", () => {
    expect(when(iso(10_000), NOW)).toBe("עכשיו");
    expect(when(iso(5 * 60_000), NOW)).toBe("לפני 5 דק׳");
    expect(when(new Date("2026-12-02T09:05:00").toISOString(), NOW)).toBe("היום 09:05");
    expect(when(new Date("2026-12-01T22:30:00").toISOString(), NOW)).toBe("אתמול 22:30");
    expect(when(new Date("2026-11-28T08:00:00").toISOString(), NOW)).toBe("28/11/2026 08:00");
  });
});

describe("eventLine", () => {
  const base = { memberId: "m1", name: "דנה", at: iso(0), title: null, text: null, seconds: null };
  it("writes each kind in Hebrew", () => {
    expect(eventLine({ ...base, kind: "visit", seconds: 30 })).toBe("נכנס/ה לאפליקציה");
    expect(eventLine({ ...base, kind: "visit", seconds: 600 })).toBe("נכנס/ה לאפליקציה (10 דק׳)");
    expect(eventLine({ ...base, kind: "view_post", title: "יום בהאנוי" })).toBe('ראה/תה את העדכון "יום בהאנוי"');
    expect(eventLine({ ...base, kind: "view_photo" })).toBe("פתח/ה תמונה");
    expect(eventLine({ ...base, kind: "listen", title: "פרק 1", seconds: 125 })).toBe('האזין/ה ל-"פרק 1" (עד 2:05)');
    expect(eventLine({ ...base, kind: "listen", title: "פרק 1", seconds: 0 })).toBe('התחיל/ה להאזין ל-"פרק 1"');
    expect(eventLine({ ...base, kind: "like" })).toBe("עשה/תה לייק ל-פריט");
    expect(eventLine({ ...base, kind: "message" })).toBe("כתב/ה בקיר האורחים");
  });
});
