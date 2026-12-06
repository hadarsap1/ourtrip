"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Toast } from "@/components/Toast";
import { ChevronForwardIcon, MapIcon, PhotosIcon, PlusIcon, PrinterIcon } from "@/components/icons";
import { PageHeader } from "@/components/ui/PageHeader";
import { askConfirm } from "@/components/ConfirmSheet";
import { SovevScreen } from "@/components/sovev/SovevScreen";
import { SharePrompt } from "@/components/sovev/SharePrompt";
import { StoryCard } from "@/components/stories/StoryCard";
import { StoryComposer } from "@/components/stories/StoryComposer";
import { ApproveStorySheet } from "@/components/stories/ApproveStorySheet";
import { PhotoDayCard } from "@/components/stories/PhotoDayCard";
import { PhotoView, type ViewedPhoto } from "@/components/photos/PhotoView";
import { getActiveTrip, listMembers } from "@/lib/data/trip";
import { getAutoLocation } from "@/lib/data/journal";
import { deleteStory, listStories, type Story } from "@/lib/data/stories";
import { listPhotos, setPhotoDate } from "@/lib/data/photos";
import { listGuestPhotos } from "@/lib/data/guests";
import { listComments, listReactions, pollFeedback } from "@/lib/data/feedback";
import { shareText, shareUrl } from "@/lib/share";
import { loosePhotoDays, mergeFeed, splitStories, storyHeadline } from "@/lib/stories";
import { todayISO } from "@/lib/format";
import { clearStoryDraft, loadStoryDraft } from "@/lib/storyDraft";
import { LoadFailed } from "@/components/LoadFailed";
import { strings } from "@/lib/strings";
import { useMember } from "@/lib/useMember";
import { readState, unreadIds } from "@/lib/storiesRead";
import { refreshUnreadStories, useUnreadStories } from "@/lib/useUnreadStories";
import { NoMemberNotice } from "@/components/NoMemberNotice";
import { NextNewFeedbackButton } from "@/components/feedback/NextNewFeedbackButton";
import type { Comment, Member, Reaction, Trip } from "@/lib/types";

/**
 * The updates ("עדכונים", 00078): what used to be the journal, the stories
 * and the photos, one feed. The family writes here with one composer and one
 * question - who sees it - and photos go in through the same composer.
 * Photos that are in no update show as one card per day; the full grid
 * (approvals, sharing, Google Photos) is one tap away. Guests read what went
 * out to them, under the map of where we've been. The chat stays apart.
 */
export function StoriesScreen() {
  const { member, memberLoading, memberFailed } = useMember();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [stories, setStories] = useState<Story[]>([]);
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [comments, setComments] = useState<Comment[]>([]);
  const [place, setPlace] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  // The list did not arrive (no signal): that is not "nothing here yet"
  // (QA 15/11/2026).
  const [loadFailed, setLoadFailed] = useState(false);
  // ?new=1 lands with the composer open
  const [composer, setComposer] = useState<{ story: Story | null } | null>(() =>
    typeof window !== "undefined" && new URLSearchParams(window.location.search).get("new") === "1"
      ? { story: null }
      : null
  );
  const [approving, setApproving] = useState<Story | null>(null);
  const [sharing, setSharing] = useState<{ text: string; url: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  // photos the reader may see (RLS / guest-photos), and how many wait for a parent
  const [photos, setPhotos] = useState<ViewedPhoto[]>([]);
  const [pendingPhotos, setPendingPhotos] = useState(0);
  const [viewing, setViewing] = useState<ViewedPhoto | null>(null);
  const scrolled = useRef(false);
  // bumped when the unsaved draft is discarded, so the banner reads storage again
  const [, setDraftTick] = useState(0);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const role = member?.role;

  const loadFeedback = useCallback(
    async (tripId: string) => {
      const [r, c] = await Promise.all([
        listReactions(tripId).catch(() => []),
        // kids read comments too, read-only (00050)
        listComments(tripId).catch(() => []),
      ]);
      setReactions(r);
      setComments(c);
    },
    []
  );

  const loadPhotos = useCallback(
    async (tripId: string) => {
      if (role === "guest") {
        // approved + shared + in the guest's groups only (rule 3), signed by the function
        setPhotos(await listGuestPhotos());
        return;
      }
      const all = await listPhotos(tripId);
      setPhotos(all.filter((p) => p.status === "approved"));
      setPendingPhotos(all.filter((p) => p.status === "pending").length);
    },
    [role]
  );

  // A guest's unread updates (Hadar 06/12/2026): marked "חדש" for this
  // visit, even after the card was read and the tab badge dropped. Updates
  // that come in while here join the set; none leave it.
  const guestId = member?.role === "guest" ? member.id : null;
  const [newIds, setNewIds] = useState<ReadonlySet<string>>(() => new Set());
  const unreadNow = useUnreadStories();

  const refresh = useCallback(
    async (tripId: string) => {
      const [list] = await Promise.all([
        listStories(tripId, role),
        // the feed still opens when the photos cannot load
        loadPhotos(tripId).catch(() => {}),
      ]);
      if (guestId) {
        const stamps = list
          .filter((x) => x.status === "approved")
          .map((x) => ({ id: x.id, at: x.published_at ?? x.created_at }));
        const ids = unreadIds(stamps, readState(guestId));
        setNewIds((prev) => (ids.every((id) => prev.has(id)) ? prev : new Set([...prev, ...ids])));
        // the tab badge counts against the same list the feed shows
        void refreshUnreadStories(guestId);
      }
      setStories(list);
      await loadFeedback(tripId);
    },
    [role, guestId, loadFeedback, loadPhotos]
  );

  const retryLoad = useCallback(async () => {
    if (!trip) return;
    try {
      await refresh(trip.id);
      setLoadFailed(false);
    } catch {
      // still no line: the notice stays, and tries again by itself
    }
  }, [trip, refresh]);

  useEffect(() => {
    if (memberLoading || !member) return;
    let cancelled = false;
    let unsubscribe = () => {};
    void (async () => {
      const activeTrip = await getActiveTrip();
      if (cancelled || !activeTrip) {
        setLoading(false);
        return;
      }
      setTrip(activeTrip);
      try {
        const [tripMembers] = await Promise.all([listMembers(activeTrip.id), refresh(activeTrip.id)]);
        if (!cancelled) setMembers(tripMembers);
        if (member.role !== "guest") {
          const here = await getAutoLocation(activeTrip.id).catch(() => null);
          if (!cancelled) setPlace(here);
        }
      } catch {
        if (!cancelled) {
          showToast(strings.common.error);
          setLoadFailed(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
      if (cancelled) return;
      unsubscribe = pollFeedback(() => void loadFeedback(activeTrip.id));
    })();
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [member, memberLoading, refresh, loadFeedback, showToast]);

  // a shared link lands on #story-<id>: scroll to it once the feed is in
  useEffect(() => {
    if (loading || scrolled.current) return;
    scrolled.current = true;
    const hash = window.location.hash.slice(1);
    if (hash) document.getElementById(hash)?.scrollIntoView({ block: "start" });
  }, [loading]);

  if (memberLoading || (member && loading)) {
    return (
      <SovevScreen>
        <p className="pt-8 text-center text-sv-ink-soft">{strings.common.loading}</p>
      </SovevScreen>
    );
  }
  if (!member || !trip) {
    return (
      <SovevScreen>
        <NoMemberNotice title={strings.stories.title} failed={memberFailed || Boolean(member)} tone="sovev" />
      </SovevScreen>
    );
  }

  // a new update left unsaved on this device (read on each render: closing
  // the composer re-renders, and the read is one small localStorage key)
  const hasDraft = loadStoryDraft(trip.id, member.id) !== null;
  const isOwner = role === "owner";
  const isGuest = role === "guest";
  const canWrite = role === "owner" || role === "kid";
  const sections = splitStories(stories, member.id);
  // whose voice is already on today's page: the nudge, as the journal had it
  const today = todayISO();
  const writersToday = new Set(stories.filter((x) => x.entry_date === today).map((x) => x.author_id)).size;
  const family = members.filter((m) => m.role !== "guest" && !m.is_preview).length;
  const roleOf = (id: string) => members.find((m) => m.id === id)?.role;
  const inUpdates = new Set(stories.flatMap((x) => x.photos.map((p) => p.photoId)));
  const feed = mergeFeed(sections.published, loosePhotoDays(photos, inUpdates));

  const offerShare = (story: Story) => {
    const url = shareUrl(window.location.origin, {
      kind: "story",
      id: story.id,
      publicSlug: story.public_slug,
      isPublic: story.visibility === "public",
    });
    setSharing({ url, text: shareText("story", storyHeadline(story), url) });
  };

  const remove = async (story: Story) => {
    if (!(await askConfirm(strings.stories.deleteConfirm))) return;
    try {
      await deleteStory(story);
      await refresh(trip.id);
    } catch {
      showToast(strings.common.error);
    }
  };

  const card = (story: Story) => {
    // RLS: a kid deletes their own entry while it is open or family-only
    const mineOpen =
      story.author_id === member.id && (story.status !== "approved" || story.visibility === "family");
    return (
      <StoryCard
        key={story.id}
        story={story}
        tripId={trip.id}
        member={member}
        members={members}
        reactions={reactions}
        comments={comments}
        onApprove={isOwner && story.status === "pending" ? () => setApproving(story) : undefined}
        // a kid edits their own story after approval too; it goes back to a
        // parent for approval (posts_guard, 00076)
        onEdit={isOwner || story.author_id === member.id ? () => setComposer({ story }) : undefined}
        onDelete={isOwner || mineOpen ? () => void remove(story) : undefined}
        onShare={
          story.status === "approved" && (role === "guest" || story.visibility !== "family")
            ? () => offerShare(story)
            : undefined
        }
        onFeedbackChanged={() => void loadFeedback(trip.id)}
        onToast={showToast}
        isNew={newIds.has(story.id)}
      />
    );
  };

  return (
    <SovevScreen>
      <div className="mx-auto max-w-lg space-y-3.5 px-[18px] pt-[26px] pb-6 sm:max-w-2xl">
        <PageHeader
          title={strings.stories.title}
          end={
            <div className="flex items-center gap-2">
              <Link
                href="/photos"
                className="ot-press flex min-h-11 items-center gap-1.5 rounded-full bg-green-soft px-3.5 text-[0.9375rem] font-medium text-green"
              >
                <PhotosIcon className="h-[18px] w-[18px]" strokeWidth={2} /> {strings.stories.allPhotos}
              </Link>
              {isOwner && (
                <Link
                  href="/memory-book"
                  aria-label={strings.stories.printBook}
                  title={strings.stories.printBook}
                  className="ot-press grid h-11 w-11 place-items-center rounded-full bg-surface text-green shadow-soft"
                >
                  <PrinterIcon className="h-5 w-5" />
                </Link>
              )}
            </div>
          }
        />

        {/* kids' photos waiting for a parent: approved in the full grid */}
        {isOwner && pendingPhotos > 0 && (
          <Link
            href="/photos"
            className="flex min-h-11 items-center justify-between rounded-card bg-warning-soft px-4 text-sm font-bold text-warning"
          >
            {strings.stories.photosPending.replace("{n}", String(pendingPhotos))}
            <span aria-hidden="true">←</span>
          </Link>
        )}

        {/* Guests: how many updates are still unread, and the way to the
            first (06/12/2026); it goes as they are read */}
        {isGuest && unreadNow.length > 0 && (
          <button
            type="button"
            onClick={() => {
              const first = feed.find((item) => item.kind === "story" && newIds.has(item.story.id));
              if (first?.kind === "story")
                document.getElementById(`story-${first.story.id}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
            }}
            className="ot-press flex min-h-12 w-full items-center justify-between gap-3 rounded-card bg-coral px-4 py-2 text-start text-on-coral shadow-soft"
          >
            <span className="text-[1.0625rem] font-semibold">
              {unreadNow.length === 1
                ? strings.stories.unreadOne
                : strings.stories.unreadMany.replace("{n}", String(unreadNow.length))}
            </span>
            <span className="shrink-0 text-sm font-bold underline">{strings.stories.unreadJump}</span>
          </button>
        )}

        {/* Guests: where we've been leads, instead of being a place of its own */}
        {isGuest && (
          <Link
            href="/map"
            className="ot-group ot-row min-h-[64px]"
          >
            <span className="ot-tile bg-green">
              <MapIcon strokeWidth={2.1} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[1.0625rem] text-ink">{strings.stories.mapCard}</span>
              <span className="block text-[0.8125rem] text-muted">{strings.stories.mapCardHint}</span>
            </span>
            <ChevronForwardIcon className="h-4 w-4 shrink-0 text-ink-faint" />
          </Link>
        )}

        {/* The family: today's question is the way in */}
        {canWrite && (
          <button
            type="button"
            onClick={() => setComposer({ story: null })}
            className="ot-press block w-full rounded-card bg-sun-tint px-4 py-4 text-start"
          >
            <span className="flex items-baseline justify-between gap-2">
              <span className="text-[1.0625rem] font-semibold leading-tight text-sun-deep">
                {strings.journal.prompt}
              </span>
              {family > 0 && (
                <span className="shrink-0 text-xs text-ink-soft">
                  {strings.journal.wroteCount
                    .replace("{n}", String(writersToday))
                    .replace("{total}", String(family))}
                </span>
              )}
            </span>
            <span className="mt-3 flex min-h-11 items-center justify-center gap-1.5 rounded-xl bg-sun-deep text-sm font-bold text-paper">
              <PlusIcon className="h-4 w-4" /> {strings.stories.newStory}
            </span>
          </button>
        )}

        {canWrite && hasDraft && !composer && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-card border border-sv-line bg-sun-tint px-4 py-3">
            <span className="text-sm font-bold text-sun-deep">{strings.stories.draftWaiting}</span>
            <span className="flex gap-2">
              <button
                type="button"
                onClick={() => setComposer({ story: null })}
                className="min-h-11 rounded-xl bg-sun-deep px-3 text-sm font-bold text-paper"
              >
                {strings.stories.draftContinue}
              </button>
              <button
                type="button"
                onClick={async () => {
                  if (!(await askConfirm(strings.stories.draftDiscardConfirm))) return;
                  clearStoryDraft(trip.id, member.id);
                  setDraftTick((n) => n + 1);
                }}
                className="min-h-11 rounded-xl border border-sv-line px-3 text-sm font-bold text-sv-ink-soft"
              >
                {strings.stories.draftDiscard}
              </button>
            </span>
          </div>
        )}

        {sections.pending.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-sv-clay">{strings.stories.pendingTitle}</h2>
            {sections.pending.map(card)}
          </section>
        )}

        {sections.drafts.length > 0 && (
          <section className="space-y-3">
            <h2 className="text-base font-bold text-ink-soft">{strings.stories.draftsTitle}</h2>
            {sections.drafts.map(card)}
          </section>
        )}

        {feed.length === 0 && loadFailed ? (
          <LoadFailed onRetry={retryLoad} />
        ) : feed.length === 0 ? (
          <p className="rounded-card border border-dashed border-sv-line p-8 text-center text-sv-ink-soft">
            {role === "guest" ? strings.stories.emptyGuest : strings.stories.empty}
          </p>
        ) : (
          <section className="space-y-5">
            {feed.map((item) =>
              item.kind === "story" ? (
                card(item.story)
              ) : (
                <PhotoDayCard
                  key={`photos-${item.day.date}`}
                  day={item.day}
                  memberId={member.id}
                  comments={comments}
                  reactions={reactions}
                  onOpen={setViewing}
                />
              )
            )}
          </section>
        )}
      </div>

      {/* parents only, like "מחכה לך" that leads here */}
      {isOwner && !composer && (
        <NextNewFeedbackButton
          targets={feed.flatMap((item) => (item.kind === "story" ? [{ postId: item.story.id }] : []))}
          comments={comments}
          reactions={reactions}
          label={strings.attention.nextStory}
        />
      )}

      {composer && canWrite && (
        <StoryComposer
          trip={trip}
          member={member}
          authorRole={composer.story ? roleOf(composer.story.author_id) : role}
          existing={composer.story}
          initialPlace={place}
          onClose={() => setComposer(null)}
          onSaved={(post, published) => {
            setComposer(null);
            if (!post) return; // queued offline; the composer said so
            void refresh(trip.id).catch(() => {});
            if (!published) {
              showToast(strings.stories.sentForApproval);
              return;
            }
            showToast(post.visibility === "family" ? strings.stories.published : strings.stories.sharedDone);
            if (post.visibility !== "family") {
              const url = shareUrl(window.location.origin, {
                kind: "story",
                id: post.id,
                publicSlug: post.public_slug,
                isPublic: post.visibility === "public",
              });
              setSharing({ url, text: shareText("story", storyHeadline(post), url) });
            }
          }}
          onToast={showToast}
        />
      )}

      {approving && (
        <ApproveStorySheet
          story={approving}
          ownerId={member.id}
          onClose={() => setApproving(null)}
          onDone={(message, published) => {
            const story = approving;
            setApproving(null);
            showToast(message);
            void refresh(trip.id).catch(() => {});
            if (published) offerShare({ ...story, status: "approved", visibility: "guests" });
          }}
          onToast={showToast}
        />
      )}

      {viewing && (
        <PhotoView
          photo={viewing}
          tripId={trip.id}
          member={member}
          members={members}
          reactions={reactions}
          comments={comments}
          onChanged={() => void loadFeedback(trip.id)}
          onToast={showToast}
          onClose={() => setViewing(null)}
          onChangeDate={
            isOwner
              ? async (date) => {
                  const id = viewing.id;
                  try {
                    await setPhotoDate(id, date);
                    setViewing((v) => (v && v.id === id ? { ...v, taken_on: date } : v));
                    showToast(strings.photos.dateSaved);
                    void loadPhotos(trip.id).catch(() => {});
                  } catch {
                    showToast(strings.common.error);
                    throw new Error("photo date failed");
                  }
                }
              : undefined
          }
        />
      )}

      {sharing && (
        <SharePrompt text={sharing.text} url={sharing.url} onClose={() => setSharing(null)} onToast={showToast} />
      )}

      <Toast message={toast} />
    </SovevScreen>
  );
}
