import { getSupabase } from "@/lib/supabase";
import { readQuery, writeQuery } from "@/lib/offline/queryCache";
import type { LearningChild } from "@/lib/learning";

const KEY = "kids-learning";

/** The signed-in kid's own game token (00115), kept on the tablet so the link
 *  carries it offline too. Null until it was fetched once. */
export async function loadGameToken(memberId: string): Promise<string | null> {
  const key = `kid-game-token:${memberId}`;
  const supabase = getSupabase();
  if (supabase) {
    const { data, error } = await supabase.rpc("kids_game_token");
    if (!error && typeof data === "string") {
      void writeQuery(key, data);
      return data;
    }
  }
  return (await readQuery<string>(key))?.data ?? null;
}

/** Parents only (kids_learning_report checks the role, 00113). Falls back to
 *  the last copy on this device when the network does not answer. */
export async function loadLearning(): Promise<{ children: LearningChild[]; savedAt: string | null }> {
  const supabase = getSupabase();
  if (!supabase) throw new Error("supabase not configured");
  const { data, error } = await supabase.rpc("kids_learning_report");
  if (!error && Array.isArray(data)) {
    const children = data as unknown as LearningChild[];
    void writeQuery(KEY, children);
    return { children, savedAt: null };
  }
  const hit = await readQuery<LearningChild[]>(KEY);
  if (hit) return { children: hit.data, savedAt: hit.savedAt };
  throw error ?? new Error("no data");
}
