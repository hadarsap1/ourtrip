// The journal ("יומן המסע"): diary lines and stories in one table since
// 00078 - migration 00043, public copies 00046.
// RLS decides what each role reads and writes; posts_guard decides what a kid
// may change. Nothing here re-implements those rules - a refused write comes
// back as an error.

import { getSupabase } from "@/lib/supabase";
import { selectAllByIds } from "@/supabase/functions/_shared/selectAll";
import { photoMedia, photoUrls, type PhotoMedia } from "@/lib/data/media";
import { photoAudienceAfterShare, photoMayGoPublic } from "@/lib/audience";
import type { TablesUpdate } from "@/lib/database.types";
import type { MemberRole, Post, PostVisibility } from "@/lib/types";

const PUBLIC_BUCKET = "public-stories";

function requireClient() {
  const supabase = getSupabase();
  if (!supabase) throw new Error("supabase not configured");
  return supabase;
}

export type StoryPhoto = {
  photoId: string;
  position: number;
  /** the photo, or a video's poster frame (00099) */
  url: string | null;
  /** the video itself; null for a photo */
  videoUrl: string | null;
  publicPath: string | null;
};

export type Story = Post & { photos: StoryPhoto[] };

export async function listStories(tripId: string, role: MemberRole | undefined): Promise<Story[]> {
  const supabase = requireClient();
  const { data: posts, error } = await supabase
    .from("posts")
    .select("*")
    .eq("trip_id", tripId)
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  if (posts.length === 0) return [];

  // RLS returns a post_photos row only when the caller may see both the story
  // and the photo - for a guest, only approved + shared photos (00043).
  // in chunks of post ids and paged: 437 links on 14/12/2026, ~11 a day
  const links = (
    await selectAllByIds(
      posts.map((p) => p.id),
      (batch, from, to) =>
        supabase.from("post_photos").select("*").in("post_id", batch).order("position").order("photo_id").order("post_id").range(from, to)
    )
  ).sort((a, b) => a.position - b.position);

  const media = await photoMedia(role, (links ?? []).map((l) => l.photo_id)).catch(
    () => new Map<string, PhotoMedia>()
  );
  return posts.map((p) => ({
    ...p,
    photos: (links ?? [])
      .filter((l) => l.post_id === p.id)
      .map((l) => ({
        photoId: l.photo_id,
        position: l.position,
        url: media.get(l.photo_id)?.url ?? null,
        videoUrl: media.get(l.photo_id)?.videoUrl ?? null,
        publicPath: l.public_path,
      })),
  }));
}

/**
 * The newest update this member may read, with its first photo - for the
 * guest home (UX pass 06/11/2026). Reads only what RLS returns: for a guest,
 * approved stories in their groups, and post_photos rows whose photo is
 * approved AND shared (rule 3); the photo is signed by guest-photos, which
 * looks it up again with the caller's JWT. null when there is none yet.
 */
export async function latestStory(
  tripId: string,
  role: MemberRole | undefined
): Promise<{ story: Post; photoUrl: string | null } | null> {
  const supabase = requireClient();
  const { data: posts, error } = await supabase
    .from("posts")
    .select("*")
    .eq("trip_id", tripId)
    .eq("status", "approved")
    .order("entry_date", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(1);
  if (error) throw new Error(error.message);
  const story = posts[0];
  if (!story) return null;
  const { data: links } = await supabase
    .from("post_photos")
    .select("photo_id")
    .eq("post_id", story.id)
    .order("position")
    .limit(1);
  const photoId = links?.[0]?.photo_id ?? null;
  if (!photoId) return { story, photoUrl: null };
  const urls = await photoUrls(role, [photoId]).catch(() => new Map<string, string | null>());
  return { story, photoUrl: urls.get(photoId) ?? null };
}

/**
 * These updates with the first photo of each - the ones a guest has not read
 * yet, for the top of the guest home (Hadar 06/12/2026). The same reads as
 * latestStory: RLS returns only stories this member may read and post_photos
 * rows whose photo is approved AND shared (rule 3), signed by guest-photos.
 * Newest out first.
 */
export async function storiesWithCover(
  tripId: string,
  role: MemberRole | undefined,
  ids: string[]
): Promise<{ story: Post; photoUrl: string | null }[]> {
  if (ids.length === 0) return [];
  const supabase = requireClient();
  const { data: posts, error } = await supabase
    .from("posts")
    .select("*")
    .eq("trip_id", tripId)
    .eq("status", "approved")
    .in("id", ids);
  if (error) throw new Error(error.message);
  if (posts.length === 0) return [];
  const links = (
    await selectAllByIds(
      posts.map((p) => p.id),
      (batch, from, to) =>
        supabase
          .from("post_photos")
          .select("post_id, photo_id, position")
          .in("post_id", batch)
          .order("position")
          .order("photo_id")
          .order("post_id")
          .range(from, to)
    ).catch(() => [] as { post_id: string; photo_id: string; position: number }[])
  ).sort((a, b) => a.position - b.position);
  const cover = new Map<string, string>();
  for (const l of links) if (!cover.has(l.post_id)) cover.set(l.post_id, l.photo_id);
  const urls = await photoUrls(role, [...cover.values()]).catch(() => new Map<string, string | null>());
  const out = (p: Post) => Date.parse(p.published_at ?? p.created_at);
  return [...posts]
    .sort((a, b) => out(b) - out(a))
    .map((story) => {
      const photoId = cover.get(story.id);
      return { story, photoUrl: photoId ? (urls.get(photoId) ?? null) : null };
    });
}

/** When each update this member may read went out - for "new since your last
 *  visit" on the guest home. Ids and times only; RLS decides which. */
export async function listStoryStamps(tripId: string): Promise<{ id: string; at: string }[]> {
  const { data, error } = await requireClient()
    .from("posts")
    .select("id, published_at, created_at")
    .eq("trip_id", tripId)
    .eq("status", "approved");
  if (error) throw new Error(error.message);
  return data.map((p) => ({ id: p.id, at: p.published_at ?? p.created_at }));
}

export type StoryInput = {
  /** optional since 00078; a public entry needs one (posts_public_has_title) */
  title: string | null;
  body: string;
  mood?: string | null;
  /** the day it is about; defaults to today in the database */
  entryDate?: string;
  placeLabel: string | null;
  countryCode?: string | null;
  dayId?: string | null;
  status: "draft" | "pending" | "approved";
  visibility: PostVisibility;
  /** for visibility 'guests': [] = every guest, else only these groups (00063) */
  audience?: string[];
  publishAfter: string | null;
};

export async function createStory(tripId: string, authorId: string, input: StoryInput): Promise<Post> {
  const { data, error } = await requireClient()
    .from("posts")
    .insert({
      trip_id: tripId,
      author_id: authorId,
      title: input.title?.trim() || null,
      body: input.body.trim(),
      mood: input.mood ?? null,
      ...(input.entryDate ? { entry_date: input.entryDate } : {}),
      place_label: input.placeLabel?.trim() || null,
      country_code: input.countryCode ?? null,
      day_id: input.dayId ?? null,
      status: input.status,
      visibility: input.visibility,
      // a public story has no group audience; a kid's family draft carries
      // the kid's choice until a parent publishes (00064)
      audience: input.visibility === "public" ? [] : (input.audience ?? []),
      publish_after: input.publishAfter,
    })
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

export async function updateStory(id: string, input: Partial<StoryInput>): Promise<Post> {
  const patch: TablesUpdate<"posts"> = {};
  if (input.title !== undefined) patch.title = input.title?.trim() || null;
  if (input.body !== undefined) patch.body = input.body.trim();
  if (input.mood !== undefined) patch.mood = input.mood;
  if (input.entryDate !== undefined) patch.entry_date = input.entryDate;
  if (input.placeLabel !== undefined) patch.place_label = input.placeLabel?.trim() || null;
  if (input.status !== undefined) patch.status = input.status;
  if (input.visibility !== undefined) patch.visibility = input.visibility;
  if (input.audience !== undefined) patch.audience = input.audience;
  // a public story has no group audience (posts_audience_not_public)
  if (input.visibility === "public") patch.audience = [];
  if (input.publishAfter !== undefined) patch.publish_after = input.publishAfter;
  const { data, error } = await requireClient()
    .from("posts")
    .update(patch)
    .eq("id", id)
    .select()
    .single();
  if (error) throw new Error(error.message);
  return data;
}

/** Replaces the story's photos with `photoIds`, in that order. */
export async function setStoryPhotos(postId: string, photoIds: string[]): Promise<void> {
  const supabase = requireClient();
  const { data: current, error } = await supabase
    .from("post_photos")
    .select("photo_id")
    .eq("post_id", postId);
  if (error) throw new Error(error.message);
  const removed = (current ?? []).map((r) => r.photo_id).filter((id) => !photoIds.includes(id));
  if (removed.length) {
    const { error: delError } = await supabase
      .from("post_photos")
      .delete()
      .eq("post_id", postId)
      .in("photo_id", removed);
    if (delError) throw new Error(delError.message);
  }
  const existing = new Set((current ?? []).map((r) => r.photo_id));
  const added = photoIds
    .map((photoId, position) => ({ post_id: postId, photo_id: photoId, position }))
    .filter((row) => !existing.has(row.photo_id));
  if (added.length) {
    const { error: insError } = await supabase.from("post_photos").insert(added);
    if (insError) throw new Error(insError.message);
  }
  // keep the order the author chose for the ones that stayed
  for (const [position, photoId] of photoIds.entries()) {
    if (!existing.has(photoId)) continue;
    await supabase.from("post_photos").update({ position }).eq("post_id", postId).eq("photo_id", photoId);
  }
}

/**
 * Parent approves and publishes. `sharePhotos` is the explicit second step of
 * DECISIONS #5, offered in the same sheet: it approves the story's photos and
 * shares them with guests, so a guests-story is not a story with holes.
 */
export async function approveStory(
  story: Story,
  visibility: PostVisibility,
  sharePhotos: boolean,
  ownerId: string,
  audience: string[] = []
): Promise<void> {
  if (sharePhotos && visibility !== "family") {
    await shareStoryPhotos(story.photos.map((p) => p.photoId), ownerId, visibility === "guests" ? audience : []);
  }
  await updateStory(story.id, { status: "approved", visibility, audience });
}

/**
 * Approves and shares the given photos with guests - a parent's explicit
 * choice in the publish / approve sheet (DECISIONS #5: approval and sharing
 * stay two columns; the parent sets both, on purpose, in one tap).
 */
export async function shareStoryPhotos(
  photoIds: string[],
  ownerId: string,
  /** the story's group audience (00063): [] shares with every guest */
  audience: string[] = []
): Promise<void> {
  if (photoIds.length === 0) return;
  const supabase = requireClient();
  // Each photo keeps the groups it was uploaded or shared for, and a group
  // story shares an everyone photo with that group only (photoAudienceAfterShare).
  const data = await selectAllByIds(photoIds, (batch, from, to) =>
    supabase.from("photos").select("id, shared_with_guests, audience").in("id", batch).order("id").range(from, to)
  );
  for (const photo of data) {
    const { error: upError } = await supabase
      .from("photos")
      .update({
        status: "approved",
        approved_by: ownerId,
        shared_with_guests: true,
        audience: photoAudienceAfterShare(photo, audience),
      })
      .eq("id", photo.id);
    if (upError) throw new Error(upError.message);
  }
}

export async function returnStoryToDraft(id: string): Promise<void> {
  await updateStory(id, { status: "draft" });
}

export async function deleteStory(story: Story): Promise<void> {
  await removePublicCopies(story);
  const { error } = await requireClient().from("posts").delete().eq("id", story.id);
  if (error) throw new Error(error.message);
}

// ---------- the open blog (00046) ----------

function publicPathFor(story: Pick<Post, "trip_id" | "id">, photoId: string): string {
  return `${story.trip_id}/${story.id}/${photoId}.jpg`;
}

/**
 * Brings the public copies in line with the story. Live public story: every
 * photo in it gets a copy in the public bucket. Anything else: every copy is
 * deleted. Runs on the parent's device after each save; the private bucket
 * is never made public (00046).
 */
export async function syncPublicCopies(story: Story): Promise<void> {
  const supabase = requireClient();
  const wantPublic = story.visibility === "public" && story.status === "approved";
  if (!wantPublic) {
    await removePublicCopies(story);
    return;
  }
  const missing = story.photos.filter((p) => !p.publicPath);
  if (missing.length === 0) return;
  const { data: rows, error } = await supabase
    .from("photos")
    .select("id, file_path, audience, status, shared_with_guests, media_type")
    .in("id", missing.map((p) => p.photoId));
  if (error) throw new Error(error.message);
  // Only an approved, shared, everyone photo goes on the open page: one the
  // parent left unshared, or kept for some groups (00064), stays in the app.
  // A video never does, nor its poster (00099): videos stay inside the app.
  for (const row of (rows ?? []).filter(photoMayGoPublic)) {
    const path = publicPathFor(story, row.id);
    // Copied inside Storage (egress, 24/11/2026): the bytes never leave
    // Supabase. Downloading the photo to the phone and uploading it again
    // cost a full photo of bandwidth each. Falls back to that when the copy
    // is refused (say, a leftover file already at `path`).
    const { error: copyError } = await supabase.storage
      .from("photos")
      .copy(row.file_path, path, { destinationBucket: PUBLIC_BUCKET });
    if (copyError) {
      const { data: blob, error: downloadError } = await supabase.storage.from("photos").download(row.file_path);
      if (downloadError || !blob) throw new Error(downloadError?.message ?? "download failed");
      const { error: uploadError } = await supabase.storage
        .from(PUBLIC_BUCKET)
        .upload(path, blob, { contentType: "image/jpeg", upsert: true });
      if (uploadError) throw new Error(uploadError.message);
    }
    const { error: linkError } = await supabase
      .from("post_photos")
      .update({ public_path: path })
      .eq("post_id", story.id)
      .eq("photo_id", row.id);
    if (linkError) throw new Error(linkError.message);
  }
}

async function removePublicCopies(story: Story): Promise<void> {
  const copied = story.photos.filter((p) => p.publicPath);
  if (copied.length === 0) return;
  const supabase = requireClient();
  await supabase.storage.from(PUBLIC_BUCKET).remove(copied.map((p) => p.publicPath!));
  await supabase
    .from("post_photos")
    .update({ public_path: null })
    .eq("post_id", story.id)
    .not("public_path", "is", null);
}

/** One story, fresh from the database (after a save, before syncing copies). */
export async function reloadStory(id: string, role: MemberRole | undefined): Promise<Story | null> {
  const supabase = requireClient();
  const { data: post } = await supabase.from("posts").select("*").eq("id", id).maybeSingle();
  if (!post) return null;
  const { data: links } = await supabase.from("post_photos").select("*").eq("post_id", id).order("position");
  const media = await photoMedia(role, (links ?? []).map((l) => l.photo_id)).catch(
    () => new Map<string, PhotoMedia>()
  );
  return {
    ...post,
    photos: (links ?? []).map((l) => ({
      photoId: l.photo_id,
      position: l.position,
      url: media.get(l.photo_id)?.url ?? null,
      videoUrl: media.get(l.photo_id)?.videoUrl ?? null,
      publicPath: l.public_path,
    })),
  };
}

export function publicPhotoUrl(path: string): string | null {
  const supabase = getSupabase();
  if (!supabase) return null;
  return supabase.storage.from(PUBLIC_BUCKET).getPublicUrl(path).data.publicUrl;
}

/** Waiting for a parent: the number on the "עוד" tile. */
export async function countPendingStories(tripId: string): Promise<number> {
  const { count } = await requireClient()
    .from("posts")
    .select("id", { count: "exact", head: true })
    .eq("trip_id", tripId)
    .eq("status", "pending");
  return count ?? 0;
}

/**
 * The place of each update the caller may read (RLS: a guest gets only the
 * approved updates shared with guests), by date - "where we've been" names a
 * day the itinerary left as a stand-in by its update (lib/visited).
 */
export async function listStoryPlaces(tripId: string): Promise<{ day: string; place: string; created_at: string }[]> {
  const supabase = requireClient();
  const { data, error } = await supabase
    .from("posts")
    .select("entry_date, place_label, created_at")
    .eq("trip_id", tripId)
    .not("place_label", "is", null);
  if (error) throw error;
  return (data ?? [])
    .filter((p) => p.entry_date && p.place_label)
    .map((p) => ({ day: p.entry_date as string, place: p.place_label as string, created_at: p.created_at }));
}
