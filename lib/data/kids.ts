import { FunctionsHttpError } from "@supabase/supabase-js";
import { getSupabase, storedAuthUserId } from "@/lib/supabase";
import { forgetOfflinePin, rememberOfflinePin, unlockOffline } from "@/lib/kidPinOffline";
import { offlineNow } from "@/lib/offline/network";
import type { Tables } from "@/lib/database.types";
import type { Member } from "@/lib/types";

export type KidDevice = Tables<"kid_devices">;

const DEVICE_TOKEN_KEY = "ourtrip-kid-device-token";
const KID_NAME_KEY = "ourtrip-kid-name";
const FRIEND_KEY = "ourtrip-friend-device"; // a friend's tablet (00110)
const UNLOCK_FLAG = "ourtrip-kid-unlocked"; // sessionStorage: cleared on restart

function requireClient() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("supabase not configured");
  return supabase;
}

async function invokeKidAuth(body: Record<string, string>): Promise<{
  status: number;
  data: Record<string, unknown>;
}> {
  const { data, error } = await requireClient().functions.invoke("kid-auth", {
    body,
  });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const payload = (await error.context
        .json()
        .catch(() => ({}))) as Record<string, unknown>;
      return { status: error.context.status, data: payload };
    }
    // Anything else (FunctionsFetchError / FunctionsRelayError) means no
    // readable reply at all: the request never completed, or it completed and
    // the browser refused to hand the response to the page. supabase-js
    // reports both as the same opaque failure, and `error.message` for them is
    // boilerplate, so normalise to a code the UI can actually say something
    // about.
    throw new Error("network");
  }
  return { status: 200, data: data as Record<string, unknown> };
}

// ---------- owner side ----------

export async function listKids(tripId: string): Promise<Member[]> {
  const { data, error } = await requireClient()
    .from("members")
    .select("*")
    .eq("trip_id", tripId)
    .eq("role", "kid")
    // the test kid of "view as" (00068) is not one of the family's kids
    .eq("is_preview", false)
    .order("display_name");
  if (error) throw new Error(error.message);
  return data;
}

export async function addKid(tripId: string, displayName: string): Promise<void> {
  const { error } = await requireClient().from("members").insert({
    trip_id: tripId,
    display_name: displayName.trim(),
    role: "kid",
  });
  if (error) throw new Error(error.message);
}

export async function listDevices(): Promise<KidDevice[]> {
  const { data, error } = await requireClient()
    .from("kid_devices")
    .select("*")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data;
}

/**
 * Revokes a device. This goes through kid-auth rather than updating the row
 * directly: setting `revoked_at` now stops RLS resolving the kid at all
 * (migration 00024), and the function additionally rotates the kid's auth
 * password once no active device is left, so the binding cannot mint a new
 * session either. A direct table UPDATE would do only half of that.
 */
export async function revokeDevice(id: string): Promise<void> {
  const { status, data } = await invokeKidAuth({
    action: "revoke",
    device_id: id,
  });
  if (status !== 200 || !data.ok) throw new Error(String(data.error ?? status));
}

/** Owner generates a one-time registration code (PIN set here). */
export async function createRegistration(
  memberId: string,
  pin: string
): Promise<string> {
  const { status, data } = await invokeKidAuth({
    action: "create-registration",
    member_id: memberId,
    pin,
  });
  if (status !== 200 || !data.ok) throw new Error(String(data.error ?? status));
  return data.code as string;
}

// ---------- kid device side ----------

export function isKidDevice(): boolean {
  try {
    return !!localStorage.getItem(DEVICE_TOKEN_KEY);
  } catch {
    return false;
  }
}

export function kidDisplayName(): string | null {
  try {
    return localStorage.getItem(KID_NAME_KEY);
  } catch {
    return null;
  }
}

/** PIN required on every cold start: session flag dies with the app. */
export function needsKidUnlock(): boolean {
  try {
    return isKidDevice() && sessionStorage.getItem(UNLOCK_FLAG) !== "1";
  } catch {
    return false;
  }
}

export function forgetKidDevice(): void {
  try {
    localStorage.removeItem(DEVICE_TOKEN_KEY);
    localStorage.removeItem(KID_NAME_KEY);
    localStorage.removeItem(FRIEND_KEY);
    forgetOfflinePin(localStorage);
    sessionStorage.removeItem(UNLOCK_FLAG);
  } catch {
    // ignore
  }
}

export type RegisterResult =
  | { status: "ok"; displayName: string }
  /** The code itself was rejected: wrong, already used, or expired. */
  | { status: "invalid" }
  /** Too many wrong codes project-wide in the last 15 minutes (00108). */
  | { status: "busy" }
  /** The code was fine and the server failed anyway - creating the kid's auth
   *  user, linking it, or writing the device row. `detail` is the step code
   *  kid-auth names (e.g. create_user_failed); the raw message is in the
   *  function log. */
  | { status: "server"; detail: string }
  | { status: "network" };

/**
 * Redeems a one-time registration code and binds this device.
 *
 * Every failure used to collapse into one thrown "invalid_code", so the tablet
 * said "the code is wrong" whatever had actually gone wrong. On the live
 * project six codes were issued on 2026-09-04 and every one expired unused,
 * with no kid ever getting an auth user - a server-side `register` failure
 * that the screen could only describe as a bad code, so the family kept asking
 * for another one. The cause has to survive to the UI.
 */
export async function registerDevice(code: string): Promise<RegisterResult> {
  let status: number;
  let data: Record<string, unknown>;
  try {
    ({ status, data } = await invokeKidAuth({ action: "register", code }));
  } catch {
    return { status: "network" };
  }

  if (status === 200 && data.ok) {
    const member = data.member as { display_name: string };
    localStorage.setItem(DEVICE_TOKEN_KEY, data.device_token as string);
    localStorage.setItem(KID_NAME_KEY, member.display_name);
    localStorage.removeItem(FRIEND_KEY);
    return { status: "ok", displayName: member.display_name };
  }

  // 400 "bad code" and 401 "invalid code" are both about the code. Anything
  // else is the server failing on a code it accepted.
  if (status === 400 || status === 401) return { status: "invalid" };
  if (status === 429) return { status: "busy" };
  return { status: "server", detail: String(data.error ?? status) };
}

export function isFriendDevice(): boolean {
  try {
    return localStorage.getItem(FRIEND_KEY) === "1";
  } catch {
    return false;
  }
}

/** Redeems a friend code (00110) with the PIN the friend's family chose, and
 *  binds this tablet the way a kid's is bound. */
async function friendAuthError(error: unknown): Promise<Exclude<RegisterResult, { status: "ok" }>> {
  if (!(error instanceof FunctionsHttpError)) return { status: "network" };
  const status = error.context.status;
  if (status === 400 || status === 401) return { status: "invalid" };
  if (status === 429) return { status: "busy" };
  const payload = (await error.context.json().catch(() => ({}))) as { error?: string };
  return { status: "server", detail: String(payload.error ?? status) };
}

/** Is a friend code live? Spends nothing: asked before the friend's family
 *  picks a PIN, so a wrong or expired code is told right away. */
export async function checkFriendCode(code: string): Promise<RegisterResult> {
  const { data, error } = await requireClient().functions.invoke("friend-auth", {
    body: { action: "check", code },
  });
  if (error) return friendAuthError(error);
  if (!data?.ok) return { status: "server", detail: String(data?.error ?? "unknown") };
  return { status: "ok", displayName: "" };
}

export async function registerFriendDevice(code: string, pin: string): Promise<RegisterResult> {
  const { data, error } = await requireClient().functions.invoke("friend-auth", {
    body: { action: "redeem", code, pin },
  });
  if (error) return friendAuthError(error);
  if (!data?.ok) return { status: "server", detail: String(data?.error ?? "unknown") };
  const member = data.member as { display_name: string };
  localStorage.setItem(DEVICE_TOKEN_KEY, data.device_token as string);
  localStorage.setItem(KID_NAME_KEY, member.display_name);
  localStorage.setItem(FRIEND_KEY, "1");
  return { status: "ok", displayName: member.display_name };
}

export type UnlockResult =
  | { status: "ok"; displayName: string }
  | { status: "wrong"; attemptsLeft: number }
  | { status: "locked"; lockedUntil: string }
  /** The project's Email auth provider is off, so no unlock can ever mint a
   *  session. A setting, not a fault - worth its own message. */
  | { status: "disabled" }
  /** No network, and this tablet cannot check the PIN by itself yet. */
  | { status: "offline" }
  | { status: "error" };

/** No network: the PIN against the verifier kept on the tablet (decision 92). */
async function unlockOnDevice(pin: string): Promise<UnlockResult> {
  const result = await unlockOffline(localStorage, storedAuthUserId(), pin);
  if (result.status === "unavailable") return { status: "offline" };
  if (result.status !== "ok") return result;
  sessionStorage.setItem(UNLOCK_FLAG, "1");
  return { status: "ok", displayName: kidDisplayName() ?? "" };
}

export async function unlockWithPin(pin: string): Promise<UnlockResult> {
  const token = localStorage.getItem(DEVICE_TOKEN_KEY);
  if (!token) return { status: "error" };

  if (offlineNow()) return unlockOnDevice(pin);
  let reply: Awaited<ReturnType<typeof invokeKidAuth>>;
  try {
    reply = await invokeKidAuth({ action: "unlock", device_token: token, pin });
  } catch {
    // no answer at all (no signal, a hotel Wi-Fi that does not really work)
    return unlockOnDevice(pin);
  }
  const { status, data } = reply;

  if (status === 423) {
    return { status: "locked", lockedUntil: String(data.locked_until ?? "") };
  }
  if (status === 401 && data.error === "wrong pin") {
    return { status: "wrong", attemptsLeft: Number(data.attempts_left ?? 0) };
  }
  if (status === 401) {
    // unknown/revoked device - force re-registration
    forgetKidDevice();
    return { status: "error" };
  }
  if (data.error === "email_provider_disabled") return { status: "disabled" };
  if (status !== 200 || !data.ok) return { status: "error" };

  const supabase = requireClient();
  const { error } = await supabase.auth.setSession({
    access_token: data.access_token as string,
    refresh_token: data.refresh_token as string,
  });
  if (error) return { status: "error" };

  const member = data.member as { display_name: string };
  // for the next cold start with no network; failing here only costs that
  const uid = storedAuthUserId();
  if (uid) await rememberOfflinePin(localStorage, uid, pin).catch(() => {});
  sessionStorage.setItem(UNLOCK_FLAG, "1");
  localStorage.setItem(KID_NAME_KEY, member.display_name);
  return { status: "ok", displayName: member.display_name };
}
