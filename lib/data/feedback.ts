// Likes and comments on stories and episodes, and the bridge that carries a
// guest's comment to the kids (migration 00045).
//
// Kids have no policy on `comments` at all; listComments is simply never
// called for them, and if it were, RLS would return nothing.

import { getSupabase } from "@/lib/supabase";
import { selectAll } from "@/supabase/functions/_shared/selectAll";
import { spreadDelay } from "@/lib/realtimeTopic";
import type { Comment, Reaction, ReactionKind } from "@/lib/types";

import type { CommentTarget, FeedbackTarget } from "@/lib/feedback";

function requireClient() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("supabase not configured");
  return supabase;
}

function commentColumns(target: CommentTarget) {
  if ("postId" in target) return { post_id: target.postId, episode_id: null };
  if ("episodeId" in target) return { post_id: null, episode_id: target.episodeId };
  // photo_id is sent only for a photo, so stories and episodes keep working on
  // a database that does not have the column yet (00077)
  return { post_id: null, episode_id: null, photo_id: target.photoId };
}

function reactionColumns(target: FeedbackTarget) {
  // the newer columns are sent only for their own target (00103)
  if ("commentId" in target) return { post_id: null, episode_id: null, comment_id: target.commentId };
  if ("messageId" in target) return { post_id: null, episode_id: null, message_id: target.messageId };
  return commentColumns(target);
}

/** The likes on wall messages only (00103), for the wall screen. */
export async function listMessageReactions(tripId: string): Promise<Reaction[]> {
  const supabase = requireClient();
  return selectAll((from, to) =>
    supabase
      .from("reactions")
      .select("*")
      .eq("trip_id", tripId)
      .not("message_id", "is", null)
      .order("created_at")
      .order("id")
      .range(from, to)
  );
}

// paged: past 1,000 rows the API drops the rest without an error (QA 14/12/2026)
export async function listReactions(tripId: string): Promise<Reaction[]> {
  const supabase = requireClient();
  return selectAll((from, to) =>
    supabase.from("reactions").select("*").eq("trip_id", tripId).order("created_at").order("id").range(from, to)
  );
}

export async function addReaction(
  tripId: string,
  memberId: string,
  target: FeedbackTarget,
  kind: ReactionKind
): Promise<void> {
  const { error } = await requireClient()
    .from("reactions")
    .insert({ trip_id: tripId, member_id: memberId, kind, ...reactionColumns(target) });
  // a double tap racing itself is not an error worth showing
  if (error && error.code !== "23505") throw new Error(error.message);
}

export async function removeReaction(id: string): Promise<void> {
  const { error } = await requireClient().from("reactions").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function listComments(tripId: string): Promise<Comment[]> {
  const supabase = requireClient();
  return selectAll((from, to) =>
    supabase.from("comments").select("*").eq("trip_id", tripId).order("created_at").order("id").range(from, to)
  );
}

export async function addComment(
  tripId: string,
  authorId: string,
  target: CommentTarget,
  body: string,
  /** the comment answered (00102); the database pins a reply to its comment's
   *  target and to the top-level comment of a thread */
  replyTo: string | null = null
): Promise<void> {
  const { error } = await requireClient()
    .from("comments")
    .insert({
      trip_id: tripId,
      author_id: authorId,
      body: body.trim(),
      ...commentColumns(target),
      // sent only for a reply, so a plain comment keeps working on a database
      // that does not have the column yet
      ...(replyTo ? { reply_to: replyTo } : {}),
    });
  if (error) throw new Error(error.message);
}

/** The guest who wrote it, or a parent (00076). Text only - the trigger pins
 *  the rest. */
export async function updateComment(id: string, body: string): Promise<void> {
  const { data, error } = await requireClient()
    .from("comments")
    .update({ body: body.trim() })
    .eq("id", id)
    .select("id");
  if (error) throw new Error(error.message);
  // RLS filters a row it will not let you touch instead of failing
  if (!data || data.length === 0) throw new Error("not allowed");
}

export async function deleteComment(id: string): Promise<void> {
  const { error } = await requireClient().from("comments").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export const FEEDBACK_REFRESH_MS = 30_000;

/**
 * Keeps likes and comments fresh without realtime. In the 100-user load test
 * the live like/comment stream was ~85% of all realtime traffic: every like
 * went out to every open screen, which pushed the project past Free tier's
 * realtime messages-per-second cap and delayed the wall by 8-15 s. The wall
 * stays live; likes and comments reload when the screen opens (the caller),
 * when it comes back into view, and about every 30 s while it is visible. Your own
 * like or comment still shows at once (the card reloads after it).
 */
export function pollFeedback(reload: () => void): () => void {
  if (typeof document === "undefined") return () => {};
  let timer: ReturnType<typeof setTimeout> | null = null;
  const schedule = () => {
    // spread, so a crowd that opened the app together does not ask together
    timer = setTimeout(() => {
      if (document.visibilityState === "visible") reload();
      schedule();
    }, spreadDelay(FEEDBACK_REFRESH_MS / 3)); // 10-50 s, 30 on average
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") reload();
  };
  schedule();
  document.addEventListener("visibilitychange", onVisible);
  return () => {
    if (timer) clearTimeout(timer);
    document.removeEventListener("visibilitychange", onVisible);
  };
}

// ---------- seen marks (00081) ----------

/** When I last looked at each target's likes and comments. RLS returns my
 *  own rows only. */
export async function listSeen(): Promise<Map<string, string>> {
  const supabase = requireClient();
  const data = await selectAll((from, to) =>
    supabase.from("feedback_seen").select("target_id, seen_at").order("target_id").range(from, to)
  );
  return new Map(data.map((row) => [row.target_id, row.seen_at]));
}

export async function markSeen(memberId: string, targetIds: string[], at: string): Promise<void> {
  if (targetIds.length === 0) return;
  const { error } = await requireClient()
    .from("feedback_seen")
    .upsert(targetIds.map((target_id) => ({ member_id: memberId, target_id, seen_at: at })));
  if (error) throw new Error(error.message);
}

/** Which updates each photo is in, so a photo's card can count the comments
 *  written on its update too. RLS: a row only when the caller may see both. */
export async function listPhotoStories(tripId: string): Promise<Map<string, string[]>> {
  const supabase = requireClient();
  const data = await selectAll((from, to) =>
    supabase
      .from("post_photos")
      .select("post_id, photo_id, posts!inner(trip_id)")
      .eq("posts.trip_id", tripId)
      .order("post_id")
      .order("photo_id")
      .range(from, to)
  );
  const byPhoto = new Map<string, string[]>();
  for (const row of data) {
    const list = byPhoto.get(row.photo_id) ?? [];
    list.push(row.post_id);
    byPhoto.set(row.photo_id, list);
  }
  return byPhoto;
}

/** One like or comment by someone else, reduced to what the "עוד" tiles need
 *  to say "something new here": its target and when. RLS filters as always. */
export type FeedbackStamp = {
  post_id: string | null;
  episode_id: string | null;
  photo_id: string | null;
  created_at: string;
};

export async function listFeedbackStamps(tripId: string, memberId: string): Promise<FeedbackStamp[]> {
  const supabase = requireClient();
  const [comments, reactions] = await Promise.all([
    selectAll((from, to) =>
      supabase
        .from("comments")
        .select("post_id, episode_id, photo_id, created_at")
        .eq("trip_id", tripId)
        .neq("author_id", memberId)
        .order("id")
        .range(from, to)
    ),
    selectAll((from, to) =>
      supabase
        .from("reactions")
        .select("post_id, episode_id, photo_id, created_at")
        .eq("trip_id", tripId)
        .neq("member_id", memberId)
        .order("id")
        .range(from, to)
    ),
  ]);
  return [...comments, ...reactions];
}
