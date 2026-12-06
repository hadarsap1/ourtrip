import { describe, expect, it } from "vitest";
import {
  forgetOfflinePin,
  LOCK_MS,
  OFFLINE_PIN_KEY,
  rememberOfflinePin,
  unlockOffline,
  type KeyValue,
} from "./kidPinOffline";

// few iterations: the logic is under test here, not PBKDF2's cost
const ITER = 1000;

function memory(): KeyValue & { map: Map<string, string> } {
  const map = new Map<string, string>();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

describe("unlockOffline", () => {
  it("opens with the PIN the server accepted, for the same login", async () => {
    const s = memory();
    await rememberOfflinePin(s, "kid-1", "123456", ITER);
    expect(await unlockOffline(s, "kid-1", "123456")).toEqual({ status: "ok" });
  });

  it("never stores the PIN itself", async () => {
    const s = memory();
    await rememberOfflinePin(s, "kid-1", "123456", ITER);
    expect(s.map.get(OFFLINE_PIN_KEY)).not.toContain("123456");
  });

  it("needs the network when no PIN was kept, no login is stored, or the login is another one", async () => {
    const s = memory();
    expect(await unlockOffline(s, "kid-1", "123456")).toEqual({ status: "unavailable" });
    await rememberOfflinePin(s, "kid-1", "123456", ITER);
    expect(await unlockOffline(s, null, "123456")).toEqual({ status: "unavailable" });
    expect(await unlockOffline(s, "someone-else", "123456")).toEqual({ status: "unavailable" });
    forgetOfflinePin(s);
    expect(await unlockOffline(s, "kid-1", "123456")).toEqual({ status: "unavailable" });
  });

  it("counts wrong PINs down and locks for 15 minutes on the 5th, even for the right PIN", async () => {
    const s = memory();
    await rememberOfflinePin(s, "kid-1", "123456", ITER);
    const t = 1_000_000;
    for (const left of [4, 3, 2, 1]) {
      expect(await unlockOffline(s, "kid-1", "000000", t)).toEqual({ status: "wrong", attemptsLeft: left });
    }
    expect((await unlockOffline(s, "kid-1", "000000", t)).status).toBe("locked");
    expect((await unlockOffline(s, "kid-1", "123456", t + LOCK_MS - 1)).status).toBe("locked");
    // after the lock: the right PIN opens, and the count starts again
    expect(await unlockOffline(s, "kid-1", "123456", t + LOCK_MS)).toEqual({ status: "ok" });
    expect(await unlockOffline(s, "kid-1", "000000", t + LOCK_MS)).toEqual({ status: "wrong", attemptsLeft: 4 });
  });

  it("a right PIN clears the wrong count", async () => {
    const s = memory();
    await rememberOfflinePin(s, "kid-1", "123456", ITER);
    await unlockOffline(s, "kid-1", "000000");
    await unlockOffline(s, "kid-1", "123456");
    expect(await unlockOffline(s, "kid-1", "000000")).toEqual({ status: "wrong", attemptsLeft: 4 });
  });
});
