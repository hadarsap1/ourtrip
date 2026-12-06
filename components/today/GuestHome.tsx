"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ComposerLink } from "@/components/ui/Composer";
import { PageHeader } from "@/components/ui/PageHeader";
import { GuestPushInvite } from "@/components/settings/GuestPushCard";
import {
  CameraIcon,
  ChevronForwardIcon,
  HeartIcon,
  MessagesIcon,
  MicIcon,
  type IconProps,
} from "@/components/icons";
import type { ComponentType } from "react";

// the icon tile of each "new since you were here" row
const FRESH_LOOK: Record<string, { Icon: ComponentType<IconProps>; tone: string }> = {
  "/photos": { Icon: CameraIcon, tone: "bg-cat-shop" },
  "/podcast": { Icon: MicIcon, tone: "bg-cat-lodging" },
  "/messages": { Icon: MessagesIcon, tone: "bg-cat-flight" },
};
import { inCountry } from "@/components/today/FamilyClock";
import { addReaction, listReactions, removeReaction } from "@/lib/data/feedback";
import { latestGuestPhotos, type GuestPhoto } from "@/lib/data/guests";
import { listQuotes } from "@/lib/data/jar";
import { listEpisodes } from "@/lib/data/podcast";
import { latestStory, listStoryStamps, storiesWithCover } from "@/lib/data/stories";
import { listMembers } from "@/lib/data/trip";
import { formatDate, formatWeekday, todayISO } from "@/lib/format";
import { countSince, newLabel, pickQuote, takeLastVisit } from "@/lib/guestVisit";
import { readState, unreadIds } from "@/lib/storiesRead";
import { familyClock } from "@/lib/inTrip";
import { kidTagText } from "@/lib/kidTag";
import { strings } from "@/lib/strings";
import { useFriendChannels } from "@/lib/useFriendChannels";
import type { JarQuote, Member, Post, Reaction } from "@/lib/types";

/** How many unread updates the top of the home shows; the rest are a link. */
const FRESH_SHOWN = 3;

type Loaded = {
  /** undefined = the update could not be fetched; null = there is none yet */
  story: Post | null | undefined;
  photoUrl: string | null;
  names: Map<string, string>;
  hearts: Reaction[];
  photos: GuestPhoto[];
  quote: JarQuote | null;
  /** the newest unread updates (up to FRESH_SHOWN), newest first */
  fresh: { story: Post; photoUrl: string | null }[];
  /** every unread update, shown or not */
  freshCount: number;
  newEpisodes: number;
  /** the update or the photos could not be fetched (not "none yet") */
  partial: boolean;
};

/**
 * The guest home as a note from the road, to this person (Hadar 15/11/2026):
 * their name, what is new since they were last here, the newest update with
 * its photo and a heart, the latest photos, one thing the kids said, and a
 * way to answer. It used to be the brand, a fixed illustration and four doors
 * that repeat the bottom bar.
 *
 * Nothing here widens what a guest may see: every read is the guest's own
 * (RLS), the photos come signed from guest-photos (rule 3: approved AND
 * shared), the quote is one a parent shared, and each block that fails to
 * load is simply left out.
 */
export function GuestHome({
  member,
  tripId,
  now,
  countryCode,
  albumFresh,
  unreadWall,
}: {
  member: Member;
  tripId: string | null;
  now: Date;
  countryCode: string | null;
  albumFresh: number;
  unreadWall: number;
}) {
  // a kid's friend (00110) has a private chat, and so may any guest a parent
  // opened one for (00122, a grandparent): every guest asks, most get none
  const friends = useFriendChannels(true);
  const g = strings.guestHome;
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  // bumped by "try again" on the partial-load line
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!tripId) return;
    let alive = true;
    // a failed photo read is told apart from "no photos yet" (UX review
    // 24/11/2026): it used to leave a thin page with no word of why
    let photosFailed = false;
    // what this guest has read is taken before the home moves its last
    // visit: an existing guest starts from that visit (lib/storiesRead.ts)
    const read = readState(member.id);
    const lastVisit = takeLastVisit();
    void Promise.all([
      latestStory(tripId, "guest").catch(() => undefined),
      // the unread updates themselves lead the home (Hadar 06/12/2026: guests
      // who came back after a while missed them), newest out first
      listStoryStamps(tripId)
        .then(async (stamps) => {
          const newestFirst = [...stamps].sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
          const ids = unreadIds(newestFirst, read);
          const shown = await storiesWithCover(tripId, "guest", ids.slice(0, FRESH_SHOWN)).catch(() => []);
          return { shown, count: ids.length };
        })
        .catch(() => ({ shown: [], count: 0 })),
      listEpisodes(tripId).catch(() => []),
      latestGuestPhotos(4).catch(() => {
        photosFailed = true;
        return [] as GuestPhoto[];
      }),
      listQuotes(tripId).catch(() => [] as JarQuote[]),
      listMembers(tripId).catch(() => [] as Member[]),
      listReactions(tripId).catch(() => [] as Reaction[]),
    ]).then(([latest, unread, episodes, photos, quotes, members, reactions]) => {
      if (!alive) return;
      // the hero is the newest unread update if there is one, else the newest
      const top = unread.shown[0];
      const story = top ? top.story : latest === undefined ? undefined : (latest?.story ?? null);
      setLoaded({
        story,
        photoUrl: top ? top.photoUrl : (latest?.photoUrl ?? null),
        names: new Map(members.map((m) => [m.id, m.display_name])),
        hearts: story ? reactions.filter((r) => r.post_id === story.id && r.kind === "heart") : [],
        photos: photos.filter((p) => p.url),
        quote: pickQuote(quotes),
        fresh: unread.shown,
        freshCount: unread.count,
        newEpisodes: countSince(episodes.map((e) => e.created_at), lastVisit),
        partial: latest === undefined || photosFailed,
      });
    });
    return () => {
      alive = false;
    };
  }, [tripId, attempt, member.id]);

  const story = loaded?.story ?? null;
  const mine = loaded?.hearts.find((r) => r.member_id === member.id) ?? null;
  const [hearting, setHearting] = useState(false);
  const toggleHeart = useCallback(async () => {
    if (!tripId || !story || hearting) return;
    setHearting(true);
    try {
      if (mine) await removeReaction(mine.id);
      else await addReaction(tripId, member.id, { postId: story.id }, "heart");
      const all = await listReactions(tripId);
      setLoaded((l) => (l ? { ...l, hearts: all.filter((r) => r.post_id === story.id && r.kind === "heart") } : l));
    } catch {
      // no line: the heart stays as it was, and the feed still has it
    } finally {
      setHearting(false);
    }
  }, [tripId, story, mine, hearting, member.id]);

  const time = familyClock(now, countryCode);
  const fresh = [
    { href: "/photos", label: newLabel(albumFresh, g.newPhoto, g.newPhotos) },
    { href: "/podcast", label: newLabel(loaded?.newEpisodes ?? 0, g.newEpisode, g.newEpisodes) },
    { href: "/messages", label: newLabel(unreadWall, g.newMessage, g.newMessages) },
  ].filter((f): f is { href: string; label: string } => f.label !== null);

  const quote = loaded?.quote ?? null;
  const speakers = quote
    ? [...quote.said_by.map((id) => loaded?.names.get(id)).filter((n): n is string => Boolean(n)), ...quote.said_by_other]
    : [];
  const author = story ? loaded?.names.get(story.author_id) : undefined;
  // the unread updates (Hadar 06/12/2026): the first is the hero, at the top
  const unreadShown = loaded?.fresh ?? [];
  const unreadCount = loaded?.freshCount ?? 0;
  const heroIsNew = unreadShown.length > 0;

  const hero = loaded === null ? (
    <div className="aspect-[4/3] animate-pulse rounded-[30px] bg-green-soft" aria-busy="true" />
  ) : story ? (
    // 4:3 like a phone photo, so a landscape shot is not cut at the
    // sides (Hadar 24/11/2026: the 330px frame of the redesign cropped it)
    <article className="ot-hero aspect-[4/3] rounded-story!">
      <Link href={`/stories#story-${story.id}`} className="ot-press absolute inset-0 block">
        {loaded.photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
          <img src={loaded.photoUrl} alt="" className="absolute inset-0 h-full w-full object-cover" />
        )}
        <div className="ot-scrim absolute inset-x-0 bottom-0 px-5 pb-[18px] pt-[70px]">
          <p className="text-[0.8125rem] font-medium text-white/80">
            {[author ? g.by.replace("{name}", author) : null, story.place_label, formatDate(story.entry_date)]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <h2 className="mb-1 mt-1 line-clamp-2 text-[1.5rem] font-semibold leading-[1.2] text-white">
            {story.title || g.latestNoTitle}
          </h2>
          {story.body && <p className="line-clamp-2 text-[0.9375rem] leading-snug text-white/90">{story.body}</p>}
        </div>
      </Link>
      {heroIsNew && (
        <span className="pointer-events-none absolute start-3 top-3 inline-flex h-8 items-center rounded-full bg-coral px-3 text-sm font-bold text-on-coral shadow-soft">
          {g.latestNew}
        </span>
      )}
      {/* the heart stays on the card, above the link (it is not part of it) */}
      <button
        type="button"
        onClick={() => void toggleHeart()}
        disabled={hearting}
        aria-pressed={mine !== null}
        aria-label={mine ? g.hearted : g.heart}
        // a glass chip over the photo (Apple polish)
        className={`ot-press absolute end-3 top-3 inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-full px-3 text-sm font-semibold backdrop-blur-md ${
          mine ? "bg-coral-soft text-coral" : "bg-white/25 text-white"
        }`}
      >
        <HeartIcon className="h-5 w-5" fill={mine ? "currentColor" : "none"} />
        {loaded.hearts.length > 0 && <span className="tabular-nums">{loaded.hearts.length}</span>}
      </button>
    </article>
  ) : story === null && loaded.story === null ? (
    // nothing shared yet: the family on the path, and a line in our own voice
    <div className="overflow-hidden rounded-[30px] bg-surface shadow-soft">
      {/* eslint-disable-next-line @next/next/no-img-element -- static brand illustration */}
      <img src="/sovev/scene.webp" alt="" className="aspect-[2/1] w-full object-cover" />
      <div className="px-5 py-4">
        <p className="ot-title2 text-[1.375rem]!">{g.emptyTitle}</p>
        <p className="mt-1 text-[0.9375rem] text-muted">{g.emptyBody}</p>
      </div>
    </div>
  ) : null;

  return (
    <div className="min-h-full bg-bg">
      <div className="mx-auto flex max-w-lg flex-col gap-4 px-[18px] pt-[26px] sm:max-w-2xl">
        <PageHeader
          title={g.hello.replace("{name}", member.display_name)}
          eyebrow={`${formatWeekday(todayISO())} ${formatDate(todayISO())}`}
          subtitle={
            time && countryCode ? (
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="h-2 w-2 shrink-0 rounded-full bg-green" />
                <span>
                  {g.theirTime.replace("{where}", inCountry(countryCode))}{" "}
                  <bdi className="tabular-nums">{time}</bdi>
                </span>
              </span>
            ) : undefined
          }
          end={
            // eslint-disable-next-line @next/next/no-img-element -- tiny static brand badge
            <img
              src="/sovev/badge.webp"
              alt=""
              width={56}
              height={56}
              className="h-14 w-14 rounded-full bg-surface object-cover shadow-soft"
            />
          }
        />

        {/* What is new leads the home, the updates themselves and not a count
            (Hadar 06/12/2026): the newest unread one as the hero, the next
            ones as rows, and a way to all of them. They stay here until read
            in the feed - opening the home does not count as reading. */}
        {unreadShown.length > 0 && (
          <section className="flex flex-col gap-2.5" aria-labelledby="guest-fresh-title">
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-coral" />
              <h2 id="guest-fresh-title" className="ot-title2">
                {unreadCount === 1 ? g.freshOne : g.freshMany.replace("{n}", String(unreadCount))}
              </h2>
            </div>
            {hero}
            {unreadShown.length > 1 && (
              <ul className="ot-group">
                {unreadShown.slice(1).map(({ story: s, photoUrl }) => (
                  <li key={s.id}>
                    <Link href={`/stories#story-${s.id}`} className="ot-row min-h-[72px]">
                      {photoUrl ? (
                        // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                        <img src={photoUrl} alt="" className="h-14 w-14 shrink-0 rounded-[14px] bg-green-soft object-cover" />
                      ) : (
                        <span aria-hidden="true" className="ot-gradient h-14 w-14 shrink-0 rounded-[14px]" />
                      )}
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[1.0625rem] font-semibold text-ink">
                          {s.title || s.body.split("\n")[0] || g.latestNoTitle}
                        </span>
                        <span className="block truncate text-[0.8125rem] text-muted">
                          {[s.place_label, formatDate(s.entry_date)].filter(Boolean).join(" · ")}
                        </span>
                      </span>
                      <span className="shrink-0 rounded-full bg-coral-soft px-2 py-0.5 text-xs font-bold text-coral">
                        {g.latestNew}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            <Link
              href="/stories"
              className="ot-press flex min-h-12 items-center justify-center rounded-full bg-green px-4 text-[1.0625rem] font-semibold text-on-green shadow-soft"
            >
              {unreadCount > unreadShown.length
                ? g.freshAll.replace("{n}", String(unreadCount))
                : g.freshRead}
            </Link>
          </section>
        )}

        {friends.map((c) => (
          <Link
            key={c.link_id}
            href="/friends"
            className="ot-press flex min-h-16 items-center justify-between gap-3 rounded-[20px] bg-green px-4 py-3 text-on-green shadow-soft"
          >
            <span className="min-w-0 truncate text-[1.0625rem] font-semibold">
              {strings.friends.guestHomeCta.replace("{name}", c.kid_name)}
            </span>
            {c.unread > 0 && (
              <span className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-surface px-1.5 text-sm font-extrabold text-ink">
                {c.unread > 9 ? "9+" : c.unread}
              </span>
            )}
          </Link>
        ))}

        {/* iOS look (30/11/2026): what is new since the last visit as an
            inset grouped list, a colored icon per kind */}
        {fresh.length > 0 && (
          <section>
            <h2 className="ot-section">{g.sinceTitle}</h2>
            <ul className="ot-group">
              {fresh.map((f) => {
                const { Icon, tone } = FRESH_LOOK[f.href] ?? FRESH_LOOK["/photos"];
                return (
                  <li key={f.href}>
                    <Link href={f.href} className="ot-row">
                      <span className={`ot-tile ${tone}`}>
                        <Icon strokeWidth={2.1} />
                      </span>
                      <span className="min-w-0 flex-1 truncate text-[1.0625rem] text-ink">{f.label}</span>
                      <ChevronForwardIcon className="h-4 w-4 shrink-0 text-ink-faint" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        {unreadShown.length === 0 && hero}

        {loaded?.partial && (
          <div role="alert" className="flex items-center justify-between gap-3 rounded-card border border-dashed border-line bg-surface px-4 py-2">
            <p className="text-sm text-muted">{g.partialLoad}</p>
            <button
              type="button"
              onClick={() => {
                // the last visit was already taken on the first load; the
                // "since you were here" counts stay as they were
                setLoaded(null);
                setAttempt((n) => n + 1);
              }}
              className="min-h-11 shrink-0 px-2 text-sm font-bold text-green"
            >
              {strings.common.retry}
            </button>
          </div>
        )}

        <GuestPushInvite />

        {loaded && loaded.photos.length > 0 && (
          <section className="flex flex-col gap-2.5">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="ot-title2">{g.photosTitle}</h2>
              <Link href="/photos" className="inline-flex min-h-8 items-center text-[0.9375rem] font-medium text-green">
                {g.photosAll}
              </Link>
            </div>
            <Link href="/photos" className="ot-press grid grid-cols-4 gap-2.5">
              {loaded.photos.map((p) => (
                // eslint-disable-next-line @next/next/no-img-element -- signed storage URL
                <img
                  key={p.id}
                  src={p.thumbUrl ?? p.url ?? ""}
                  alt={p.caption ?? ""}
                  className="aspect-square w-full rounded-[16px] bg-green-soft object-cover"
                />
              ))}
            </Link>
          </section>
        )}

        {/* the quiet row: the jar and "whose parents are you" */}
        {quote ? (
          <Link href="/jar" className="ot-press block rounded-[20px] bg-surface px-4 py-3.5 shadow-soft">
            <p className="text-[0.8125rem] font-medium text-muted">{g.quoteTitle}</p>
            <p className="mt-1 line-clamp-3 text-lg font-medium leading-snug text-ink">״{quote.quote}״</p>
            {speakers.length > 0 && <p className="mt-1 text-sm font-medium text-muted">{speakers.join(", ")}</p>}
          </Link>
        ) : (
          loaded && (
            // the jar has no tab for guests: without a quote this is the way in
            <Link
              href="/jar"
              className="flex min-h-11 items-center justify-between gap-2 px-1 text-[0.9375rem] font-medium text-muted"
            >
              <span>{g.jarTile}</span>
              <span className="shrink-0 font-medium text-green">{g.jarOpen}</span>
            </Link>
          )
        )}

        <Link
          href="/settings"
          className="flex min-h-[44px] items-center justify-center gap-2 text-sm font-medium text-green"
        >
          {(member.kid_names ?? []).length > 0 ? (
            <>
              <span className="min-w-0 truncate text-muted">{kidTagText(member.kid_names)}</span>
              <span className="shrink-0 underline">{strings.kidTag.homeEdit}</span>
            </>
          ) : (
            <span className="underline">{strings.kidTag.homeAdd}</span>
          )}
        </Link>

        {/* rides just above the bottom bar while the page scrolls (N1). A
            sticky offset counts from inside <main>'s padding (--nav-room),
            hence the subtraction: it ends 12px above the bar. */}
        {/* its own cream ground (and a fade above it, and a band down to the
            bar) so the page never shows through around it while scrolling */}
        <div className="sticky bottom-[calc(100px+env(safe-area-inset-bottom)-var(--nav-room))] z-10 -mx-[18px] bg-gradient-to-t from-bg from-70% to-transparent px-[18px] pt-5 pb-1 shadow-[0_12px_0_var(--bg)] lg:bottom-4">
          <ComposerLink href="/messages" label={g.writeUs} cta={g.writeUsCta} />
        </div>
      </div>
    </div>
  );
}
