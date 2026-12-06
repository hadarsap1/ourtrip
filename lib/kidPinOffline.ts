// The kid's PIN checked on the tablet when there is no network (decision 92).
//
// Online the PIN is verified by kid-auth on the server, as before. A kid's
// login stays on the tablet between opens (supabase-js keeps it in
// localStorage); the PIN on every cold start is a screen lock in front of it,
// not what guards the data - RLS does. So the screen lock may be checked on
// the device: after each PIN the server accepted, a PBKDF2 verifier of it is
// kept here, tied to the auth user it unlocked. Offline, a PIN that matches it
// opens the app, after the same 5 tries / 15 minutes the server allows.
// The PIN itself is never stored.

export const OFFLINE_PIN_KEY = "ourtrip-kid-pin-offline";
export const OFFLINE_TRIES_KEY = "ourtrip-kid-pin-offline-tries";
export const PIN_ITERATIONS = 210_000;
export const MAX_TRIES = 5;
export const LOCK_MS = 15 * 60_000;

type Verifier = { v: 1; uid: string; salt: string; hash: string; iter: number };
type Tries = { wrong: number; lockedUntil: number };

export type KeyValue = Pick<Storage, "getItem" | "setItem" | "removeItem">;

export type OfflineUnlock =
  | { status: "ok" }
  | { status: "wrong"; attemptsLeft: number }
  | { status: "locked"; lockedUntil: string }
  /** no verifier for the login on this tablet: the PIN needs the network once */
  | { status: "unavailable" };

const toB64 = (bytes: Uint8Array) => btoa(String.fromCharCode(...bytes));
const fromB64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

async function derive(pin: string, salt: Uint8Array, iter: number): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(pin), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt: salt as BufferSource, iterations: iter },
    key,
    256
  );
  return toB64(new Uint8Array(bits));
}

function read<T>(store: KeyValue, key: string): T | null {
  try {
    const raw = store.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** After the server accepted `pin` for auth user `uid`. */
export async function rememberOfflinePin(store: KeyValue, uid: string, pin: string, iter = PIN_ITERATIONS): Promise<void> {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const verifier: Verifier = { v: 1, uid, salt: toB64(salt), hash: await derive(pin, salt, iter), iter };
  store.setItem(OFFLINE_PIN_KEY, JSON.stringify(verifier));
  store.removeItem(OFFLINE_TRIES_KEY);
}

export function forgetOfflinePin(store: KeyValue): void {
  store.removeItem(OFFLINE_PIN_KEY);
  store.removeItem(OFFLINE_TRIES_KEY);
}

/** `uid` is the login stored on this tablet now (null = none). */
export async function unlockOffline(store: KeyValue, uid: string | null, pin: string, now = Date.now()): Promise<OfflineUnlock> {
  const verifier = read<Verifier>(store, OFFLINE_PIN_KEY);
  // no login to open, or the verifier belongs to another login
  if (!uid || !verifier || verifier.v !== 1 || verifier.uid !== uid) return { status: "unavailable" };

  const tries = read<Tries>(store, OFFLINE_TRIES_KEY) ?? { wrong: 0, lockedUntil: 0 };
  if (now < tries.lockedUntil) return { status: "locked", lockedUntil: new Date(tries.lockedUntil).toISOString() };

  const hash = await derive(pin, fromB64(verifier.salt), verifier.iter);
  if (hash === verifier.hash) {
    store.removeItem(OFFLINE_TRIES_KEY);
    return { status: "ok" };
  }
  // a lock resets the count to 0, so one that ran out starts a fresh count
  const wrong = tries.wrong + 1;
  if (wrong >= MAX_TRIES) {
    const lockedUntil = now + LOCK_MS;
    store.setItem(OFFLINE_TRIES_KEY, JSON.stringify({ wrong: 0, lockedUntil }));
    return { status: "locked", lockedUntil: new Date(lockedUntil).toISOString() };
  }
  store.setItem(OFFLINE_TRIES_KEY, JSON.stringify({ wrong, lockedUntil: 0 }));
  return { status: "wrong", attemptsLeft: MAX_TRIES - wrong };
}
