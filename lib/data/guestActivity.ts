// Guests' visits and the parents' activity screen (00118).
// record_guest_visit: a guest's own visit, nothing for anyone else.
// guest_activity: parents only (null for anyone else), read under their RLS.

import { getSupabase } from "@/lib/supabase";
import { parseGuestActivity, type GuestActivity } from "@/lib/guestActivity";

type Rpc = (fn: string, args?: Record<string, unknown>) => PromiseLike<{ data: unknown; error: { message?: string } | null }>;

function rpc(): { call: Rpc } | null {
  const supabase = getSupabase();
  if (!supabase) return null;
  // the functions are not in the generated types until they are regenerated
  const fn = supabase.rpc as unknown as Rpc;
  return { call: (name, args) => fn.call(supabase, name, args) };
}

export async function recordGuestVisit(): Promise<void> {
  const client = rpc();
  if (!client) return;
  const { error } = await client.call("record_guest_visit");
  if (error) throw new Error(error.message ?? "record_guest_visit failed");
}

/** Every guest with totals and the latest events, or one guest's events. */
export async function loadGuestActivity(tripId: string, memberId?: string): Promise<GuestActivity> {
  const client = rpc();
  if (!client) throw new Error("supabase not configured");
  const { data, error } = await client.call("guest_activity", {
    p_trip_id: tripId,
    ...(memberId ? { p_member_id: memberId } : {}),
  });
  if (error) throw new Error(error.message ?? "guest_activity failed");
  return parseGuestActivity(data);
}
