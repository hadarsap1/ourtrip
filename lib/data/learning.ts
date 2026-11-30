import { getSupabase } from "@/lib/supabase";
import { readQuery, writeQuery } from "@/lib/offline/queryCache";
import type { LearningChild } from "@/lib/learning";

const KEY = "kids-learning";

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
