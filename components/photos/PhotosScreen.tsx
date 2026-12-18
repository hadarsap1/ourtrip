"use client";

import { SignedImg } from "@/components/photos/SignedImg";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { Toast } from "@/components/Toast";
import { useUndoToast } from "@/components/ui/UndoToast";
import { getActiveTrip } from "@/lib/data/trip";
import { listDays } from "@/lib/data/itinerary";
import { groupByPlace, placeByDate, type PlaceGroup } from "@/lib/photoPlaces";
import {
  listGuestGooglePhotos,
  listGuestPhotosWithAlbums,
  type GuestAlbumPhoto,
  type GuestGooglePhoto,
  type GuestPhoto,
} from "@/lib/data/guests";
import {
  approvePhoto,
  deletePhoto,
  backfillThumbnails,
  listPhotos,
  rejectPhoto,
  setPhotoAudience,
  setPhotoShared,
  updatePhotoCaption,
  uploadPhoto,
  setPhotoDate,
  type PhotoWithUrl,
} from "@/lib/data/photos";
import Link from "next/link";
import { CheckIcon, CloseIcon } from "@/components/icons";
import { FeedbackCount } from "@/components/feedback/FeedbackCount";
import { askConfirm } from "@/components/ConfirmSheet";
import { strings } from "@/lib/strings";
import { failureText } from "@/lib/failureText";
import { LoadFailed } from "@/components/LoadFailed";
import { useMember } from "@/lib/useMember";
import type { ItineraryDay, Trip } from "@/lib/types";
import { GooglePhotosSection } from "./GooglePhotosSection";
import { AudienceSheet } from "@/components/AudienceSheet";
import { listMyGroups } from "@/lib/data/groups";
import { CaptionSheet, PhotoCaption } from "./PhotoCaption";
import { PhotoView, type ViewedPhoto } from "./PhotoView";
import { VideoBadge, VideoFrame } from "./VideoFrame";
import { usePhotoFeedback, type FeedbackBadge } from "./usePhotoFeedback";
import { PhotoPlacesMap } from "./PhotoPlacesMap";
import { PlaceHeader } from "./PlaceHeader";
import { flagEmoji } from "@/lib/countries";
import { FabPicker } from "@/components/ui/Fab";
import { PageHeader } from "@/components/ui/PageHeader";
import { SegmentedControl } from "@/components/SegmentedControl";
import { listAlbums, type Album } from "@/lib/data/albums";
import { AlbumsView, type AlbumPhotoStats } from "./AlbumsView";
import { useContentViews } from "@/lib/useContentViews";
import { viewersOf } from "@/lib/views";
import { nextAfter } from "@/lib/feedback";
import { draftScopes } from "@/lib/useTextDraft";

type View = "places" | "albums";
const VIEWS: readonly { value: View; label: string }[] = [
  { value: "places", label: strings.albums.tabPlaces },
  { value: "albums", label: strings.albums.tabAlbums },
];

/** /photos?album=<id> - the home's "new in the album" line opens it */
function albumFromUrl(): string | null {
  try {
    return new URLSearchParams(window.location.search).get("album");
  } catch {
    return null;
  }
}

// Photos are a place of their own again, by place (Hadar 01/11/2026): a small
// map of where they were taken, then one section per stretch of the trip,
// newest first, photos in the order they were taken.

/** /photos?photo=<id> - "מחכה לך"'s new-comment pill opens that photo
 *  (Hadar 22/11/2026). Takes the id off the URL, so closing the photo or a
 *  reload does not open it again. */
function takePhotoFromUrl(): string | null {
  try {
    const url = new URL(window.location.href);
    const id = url.searchParams.get("photo");
    if (id) {
      url.searchParams.delete("photo");
      window.history.replaceState(window.history.state, "", url.pathname + url.search + url.hash);
    }
    return id;
  } catch {
    return null;
  }
}

const sectionId = (key: string) => `place-${encodeURIComponent(key)}`;

function scrollToPlace(key: string) {
  document.getElementById(sectionId(key))?.scrollIntoView({ behavior: "smooth", block: "start" });
}

/** ?from=YYYY-MM-DD&to=YYYY-MM-DD - a stop opened from "where we've been". */
function rangeFromUrl(): { from: string; to: string } | null {
  if (typeof window === "undefined") return null;
  const q = new URLSearchParams(window.location.search);
  const from = q.get("from");
  const to = q.get("to");
  return from && to && /^\d{4}-\d{2}-\d{2}$/.test(from) && /^\d{4}-\d{2}-\d{2}$/.test(to) ? { from, to } : null;
}

/**
 * iOS-Photos style (decision 84): a row of places to jump to, the map, then
 * a section per place - its heading stays at the top while its photos
 * scroll - in a three-column grid of square tiles. `tile` draws one photo.
 * Opened for one stop (?from&to), only that stop shows, with a way back.
 */
// The first rows of the grid load at once, not lazily (30/11/2026): from Asia
// every picture takes about a second from the server, and iOS starts a lazy
// one only when it is almost on screen, so the first screen filled slowly.
const EAGER_TILES = 15;
const EagerTiles = createContext<ReadonlySet<string>>(new Set());

function PlaceSections<P extends { id: string }>({
  groups,
  tile,
}: {
  groups: PlaceGroup<P>[];
  tile: (photo: P) => React.ReactNode;
}) {
  const [range, setRange] = useState(rangeFromUrl);
  const shown = range ? groups.filter((g) => g.to >= range.from && g.from <= range.to) : groups;
  const eager = new Set(shown.flatMap((g) => g.photos).slice(0, EAGER_TILES).map((p) => p.id));
  // one button per place, newest first; it jumps to that place's newest section
  const places: { key: string; label: string; flag: string | null }[] = [];
  const seen = new Set<string>();
  for (const g of shown) {
    const label = g.place ?? strings.photos.noPlace;
    if (seen.has(label)) continue;
    seen.add(label);
    places.push({ key: g.key, label, flag: g.country_code ? flagEmoji(g.country_code) : null });
  }
  return (
    <EagerTiles.Provider value={eager}>
      {range && (
        <div className="flex items-center justify-between gap-2 rounded-[14px] bg-green-soft px-4 py-2 text-green">
          <span className="min-w-0 truncate text-[0.9375rem] font-semibold">
            {strings.photos.rangeShowing.replace("{place}", places.map((p) => p.label).join(", "))}
          </span>
          <button
            type="button"
            onClick={() => {
              setRange(null);
              window.history.replaceState(null, "", window.location.pathname);
            }}
            className="ot-press min-h-9 shrink-0 rounded-full bg-surface px-3 text-[0.8125rem] font-semibold text-green"
          >
            {strings.photos.rangeAll}
          </button>
        </div>
      )}
      {!range && places.length > 1 && (
        <nav aria-label={strings.photos.jumpLabel} className="-mx-[18px] flex gap-1.5 overflow-x-auto px-[18px] pb-0.5">
          {places.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => scrollToPlace(p.key)}
              className="ot-press min-h-9 shrink-0 rounded-full bg-surface px-3.5 text-[0.9375rem] font-medium text-ink shadow-soft"
            >
              {p.flag && <span aria-hidden="true" className="me-1">{p.flag}</span>}
              <bdi>{p.label}</bdi>
            </button>
          ))}
        </nav>
      )}
      {!range && <PhotoPlacesMap groups={shown} onPick={scrollToPlace} />}
      {shown.map((group) => (
        <section key={group.key} id={sectionId(group.key)} className="ot-place-section scroll-mt-12">
          {/* opaque, not blurred: a blur layer per place over a grid of photos
              made the screen slow to open on an iPhone (30/11/2026) */}
          <div className="sticky top-11 z-10 -mx-[18px] bg-bg px-[18px] pt-1">
            <PlaceHeader group={group} />
          </div>
          <ul className="-mx-[18px] grid grid-cols-3 gap-0.5 sm:mx-0 sm:grid-cols-4 sm:gap-1">{group.photos.map(tile)}</ul>
        </section>
      ))}
    </EagerTiles.Provider>
  );
}

export function PhotosScreen() {
  const { member } = useMember();
  if (member?.role === "guest") return <GuestPhotosView />;
  return <FamilyPhotosView />;
}

// Guest portal: approved+shared photos only, grouped by day (Sprint 7).
// Rows and URLs both come from the guest-photos Edge Function.
function GuestPhotosView() {
  const { member } = useMember();
  const [photos, setPhotos] = useState<GuestPhoto[]>([]);
  const [googlePhotos, setGooglePhotos] = useState<GuestGooglePhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [tripId, setTripId] = useState<string | null>(null);
  const [viewing, setViewing] = useState<ViewedPhoto | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const feedback = usePhotoFeedback(tripId);
  // the albums tab shows only once a parent shared an album (00087)
  const [initialAlbum] = useState(albumFromUrl);
  const [view, setView] = useState<View>(initialAlbum ? "albums" : "places");
  const [hasAlbums, setHasAlbums] = useState(false);
  const [albumPhotos, setAlbumPhotos] = useState<GuestAlbumPhoto[]>([]);
  useEffect(() => {
    if (!tripId) return;
    let cancelled = false;
    void listAlbums(tripId)
      .then((r) => !cancelled && setHasAlbums(r.length > 0))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  // The photos did not arrive (no signal, or guest-photos is down): that is
  // not "no photos yet". A grandparent on a weak line was told the album was
  // empty (QA 15/11/2026).
  const [loadFailed, setLoadFailed] = useState(false);
  const alive = useRef(true);
  const load = useCallback(async () => {
    const [p, g, t] = await Promise.all([
      listGuestPhotosWithAlbums().catch(() => null),
      listGuestGooglePhotos().catch(() => [] as GuestGooglePhoto[]),
      getActiveTrip().catch(() => null),
    ]);
    if (!alive.current) return;
    setLoadFailed(p === null);
    setPhotos(p?.photos ?? []);
    setAlbumPhotos(p?.albumPhotos ?? []);
    setGooglePhotos(g);
    setTripId(t?.id ?? null);
    setLoading(false);
  }, []);

  useEffect(() => {
    alive.current = true;
    void load();
    return () => {
      alive.current = false;
    };
  }, [load]);

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8">
        <p className="text-center text-ink-soft">{strings.common.loading}</p>
      </div>
    );
  }

  // the place comes with each photo from guest-photos (guests cannot read
  // the itinerary days themselves, 00009)
  const groups = groupByPlace(photos, (p) => ({
    place: p.place ?? null,
    country_code: p.country_code ?? null,
    lat: p.lat ?? null,
    lng: p.lng ?? null,
  }));

  const byCountry = new Map<string, GuestGooglePhoto[]>();
  for (const photo of googlePhotos) {
    const key = photo.country || strings.googlePhotos.noGroup;
    const list = byCountry.get(key) ?? [];
    list.push(photo);
    byCountry.set(key, list);
  }

  const isEmpty = photos.length === 0 && googlePhotos.length === 0;
  const guestTile = (photo: GuestPhoto) => (
    <PhotoTile photo={photo} badge={feedback.photoBadge(photo.id)} onOpen={() => setViewing(photo)} />
  );

  return (
    <div className="mx-auto max-w-lg space-y-3.5 px-[18px] pt-[26px] pb-6">
      <PageHeader title={strings.photos.title} />
      {hasAlbums && (
        <SegmentedControl options={VIEWS} value={view} onChange={setView} ariaLabel={strings.albums.tabsLabel} />
      )}
      {hasAlbums && view === "albums" && tripId && member ? (
        <AlbumsView
          tripId={tripId}
          memberId={member.id}
          role="guest"
          photos={albumPhotos}
          tile={(photo) => <PhotoTile photo={photo} badge={NO_BADGE} onOpen={() => setViewing(photo)} />}
          stats={(id) => ({ views: null, ...feedback.photoBadge(id) })}
          initialAlbumId={initialAlbum}
          onToast={setToast}
        />
      ) : (
      <>
      {loadFailed && <LoadFailed onRetry={load} />}
      {isEmpty && !loadFailed && (
        <p className="rounded-card bg-surface p-8 text-center text-sm text-ink-soft shadow-card">
          {strings.photos.empty}
        </p>
      )}

      <PlaceSections
        groups={groups}
        tile={(photo) => (
          // the text is in the viewer now (iOS Photos grid, decision 84)
          <li key={photo.id} className="relative">
            {guestTile(photo)}
          </li>
        )}
      />

      {googlePhotos.length > 0 && (
        <div className="space-y-3 border-t border-hairline pt-4">
          <h2 className="text-lg font-bold text-ink">
            {strings.googlePhotos.title}
          </h2>
          {[...byCountry.entries()].map(([countryName, list]) => (
            <section key={countryName}>
              <h3 className="mb-1.5 px-1 text-sm font-semibold text-ink-soft">
                {countryName}
              </h3>
              <ul className="grid grid-cols-3 gap-1.5">
                {list.map((photo) => (
                  <li
                    key={photo.id}
                    className="aspect-square overflow-hidden rounded-xl bg-paper-deep shadow-sm"
                  >
                    {photo.url && (
                      // eslint-disable-next-line @next/next/no-img-element -- signed URL
                      <img
                        src={photo.thumbUrl ?? photo.url}
                        alt={photo.filename ?? ""}
                        loading="lazy"
                        className="h-full w-full object-cover"
                      />
                    )}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      </>
      )}

      {viewing && tripId && member && (
        <PhotoView
          photo={viewing}
          {...neighbours(groups.flatMap((g) => g.photos), viewing.id, setViewing)}
          tripId={tripId}
          member={member}
          members={feedback.members}
          reactions={feedback.reactions}
          comments={feedback.comments}
          onChanged={() => void feedback.reload()}
          onToast={setToast}
          onClose={() => setViewing(null)}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}

function FamilyPhotosView() {
  const { member } = useMember();
  const [trip, setTrip] = useState<Trip | null>(null);
  const [photos, setPhotos] = useState<PhotoWithUrl[]>([]);
  // the itinerary days: a photo's place is the day it was taken on
  const [days, setDays] = useState<ItineraryDay[]>([]);
  const [loading, setLoading] = useState(true);
  // the list did not load: say so, never "no photos yet"
  const [loadFailed, setLoadFailed] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // guest groups (00063): a parent can limit a shared photo to some of them
  const [groups, setGroups] = useState<string[]>([]);
  const [audienceFor, setAudienceFor] = useState<PhotoWithUrl | null>(null);
  const [captionFor, setCaptionFor] = useState<PhotoWithUrl | null>(null);
  // a tapped photo, open with its likes and comments (00077)
  const [viewing, setViewing] = useState<PhotoWithUrl | null>(null);
  // photos opened this visit: their "new" is done for "the next with a new
  // comment" at once, before the seen mark (1.5 s on screen) lands
  const [openedNew, setOpenedNew] = useState<ReadonlySet<string>>(new Set());
  if (viewing && !openedNew.has(viewing.id)) setOpenedNew(new Set(openedNew).add(viewing.id));
  const { show: showUndo, toast: undoToast } = useUndoToast();
  // by place (#47) or by theme (00087, #58)
  const [initialAlbum] = useState(albumFromUrl);
  const [view, setView] = useState<View>(initialAlbum ? "albums" : "places");
  // names for the approval queue ("לאלבום: אווירה") and its share-in-one-tap
  const [albums, setAlbums] = useState<Album[]>([]);

  const openLinkedPhoto = useCallback((list: PhotoWithUrl[]) => {
    const id = takePhotoFromUrl();
    const hit = id ? list.find((p) => p.id === id) : undefined;
    if (hit) setViewing(hit);
  }, []);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3500);
  }, []);

  const refresh = useCallback(async (tripId: string) => {
    // album photos too: the albums tab and the approval queue need them
    const [list] = await Promise.all([
      listPhotos(tripId, { albums: "include" }),
      listAlbums(tripId)
        .then(setAlbums)
        .catch(() => {}),
    ]);
    setPhotos(list);
    return list;
  }, []);
  const feedback = usePhotoFeedback(trip?.id ?? null, true);
  // guests' views of album photos (00085): parents only, null for the rest
  const views = useContentViews(member?.role === "owner" && trip ? trip.id : null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const activeTrip = await getActiveTrip();
      if (cancelled || !activeTrip) {
        setLoading(false);
        return;
      }
      setTrip(activeTrip);
      // the places are a nicety: without them the photos still show, by day
      void listDays(activeTrip.id)
        .then((d) => !cancelled && setDays(d))
        .catch(() => {});
      try {
        const list = await refresh(activeTrip.id);
        if (!cancelled) openLinkedPhoto(list);
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh, openLinkedPhoto]);

  const retryLoad = useCallback(async () => {
    if (!trip) return;
    try {
      await refresh(trip.id);
      setLoadFailed(false);
      void listDays(trip.id)
        .then(setDays)
        .catch(() => {});
    } catch {
      // still failing: the card stays, and retries again when the line is back
    }
  }, [trip, refresh]);

  // the + opens the picker straight away; photos go to the grid, in no update
  // (Hadar 04/11/2026, amends #46). A parent's photo is approved but not
  // shared - sharing stays its own step (rule 3, DECISIONS #5).
  const [uploading, setUploading] = useState(false);
  const uploadFiles = useCallback(
    async (files: File[]) => {
      if (!trip || !member || uploading) return;
      setUploading(true);
      try {
        for (const file of files) {
          await uploadPhoto({ tripId: trip.id, memberId: member.id, isOwner: member.role === "owner", file });
        }
        showToast(strings.photos.uploadedOwner);
      } catch {
        showToast(failureText());
      } finally {
        setUploading(false);
        await refresh(trip.id).catch(() => {});
      }
    },
    [trip, member, uploading, refresh, showToast]
  );

  // an upload into an album: the photo belongs to it only. A parent's upload
  // into a shared album is shared at once - the button said so (#58); a
  // kid's waits for a parent, unshared, whatever is sent (00001 trigger).
  const uploadForAlbum = useCallback(
    async (files: File[], album: Album): Promise<number> => {
      if (!trip || !member) return 0;
      const isOwnerUpload = member.role === "owner";
      let n = 0;
      try {
        for (const file of files) {
          await uploadPhoto({
            tripId: trip.id,
            memberId: member.id,
            isOwner: isOwnerUpload,
            file,
            albumId: album.id,
            share: isOwnerUpload && album.shared_with_guests,
          });
          n += 1;
        }
      } finally {
        await refresh(trip.id).catch(() => {});
      }
      return n;
    },
    [trip, member, refresh]
  );

  const isOwnerRole = member?.role === "owner";

  // photos from before thumbnails (00105) get theirs from a parent's device,
  // once per visit, after the screen has settled
  const backfilled = useRef(false);
  useEffect(() => {
    if (!isOwnerRole || photos.length === 0 || backfilled.current) return;
    const timer = setTimeout(() => {
      backfilled.current = true;
      void backfillThumbnails(photos);
    }, 5000);
    return () => clearTimeout(timer);
  }, [isOwnerRole, photos]);

  useEffect(() => {
    if (!trip || !isOwnerRole) return;
    let cancelled = false;
    void listMyGroups("owner")
      .then((g) => !cancelled && setGroups(g))
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [trip, isOwnerRole]);

  const run = useCallback(
    async (action: () => Promise<void>) => {
      if (!trip) return;
      try {
        await action();
        await refresh(trip.id);
      } catch {
        showToast(failureText());
      }
    },
    [trip, refresh, showToast]
  );

  if (loading) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8">
        <p className="text-center text-ink-soft">{strings.common.loading}</p>
      </div>
    );
  }

  const isOwner = member?.role === "owner";
  const albumStats = (id: string): AlbumPhotoStats => ({
    views: views ? viewersOf(views, { photoId: id }, feedback.members).length : isOwner ? 0 : null,
    ...feedback.photoBadge(id),
  });
  // the approval queue holds album photos too; everything else splits:
  // album photos live in their album only (00087, #58)
  const pending = photos.filter((p) => p.status === "pending");
  const seenBy = (p: PhotoWithUrl) => p.status !== "rejected" || p.uploaded_by === member?.id;
  const gridPhotos = photos.filter((p) => p.album_id === null);
  const albumPhotos = photos.filter((p) => p.album_id !== null && (isOwner ? p.status !== "rejected" : seenBy(p)));
  const visible = isOwner ? gridPhotos.filter((p) => p.status !== "pending") : gridPhotos.filter(seenBy);
  const albumById = new Map(albums.map((a) => [a.id, a]));
  const orderedGroups = groupByPlace(visible, placeByDate(days));
  // the photos with a like or comment new to me, in screen order (the grid,
  // then the albums), for "לתמונה הבאה עם תגובה חדשה" in the viewer - parents,
  // like "מחכה לך" that opens the first (Hadar 01/12/2026)
  const viewOrder = [...orderedGroups.flatMap((g) => g.photos), ...albumPhotos];
  const newIds = isOwner
    ? viewOrder.filter((p) => !openedNew.has(p.id) && feedback.photoBadge(p.id).isNew).map((p) => p.id)
    : [];
  const nextNewId = viewing ? nextAfter(newIds, viewing.id) : null;
  const nextNewPhoto = nextNewId ? viewOrder.find((p) => p.id === nextNewId) : undefined;
  const applyShared = (photo: PhotoWithUrl, next: boolean) => {
    setPhotos((prev) => prev.map((x) => (x.id === photo.id ? { ...x, shared_with_guests: next } : x)));
    setViewing((v) => (v && v.id === photo.id ? { ...v, shared_with_guests: next } : v));
    void setPhotoShared(photo.id, next).catch(() => showToast(strings.common.error));
  };
  // Sharing reaches the guests at once, so say so and offer undo for a few
  // seconds (Apple review 30/11/2026: one tap on a tile used to be silent).
  const toggleShared = (photo: PhotoWithUrl, next: boolean) => {
    applyShared(photo, next);
    showUndo(next ? strings.photos.sharedToast : strings.photos.unsharedToast, () => applyShared(photo, !next));
  };
  // a photo's controls, in the viewer (they used to sit under every tile)
  const manageOf = (photo: PhotoWithUrl) => (
    <div className="space-y-2 text-sm">
                {(isOwner || photo.uploaded_by === member?.id) && (
                  <button
                    type="button"
                    onClick={() => setCaptionFor(photo)}
                    // reads as the field it opens (the caption sheet keeps the
                    // kid-edit-goes-back-to-approval rule in one place)
                    className={`flex min-h-10 w-full items-center rounded-xl bg-bg px-3 text-start ot-press ${photo.caption ? "font-bold text-green" : "text-muted"}`}
                  >
                    {photo.caption ? strings.photos.editText : strings.photos.addText}
                  </button>
                )}
                {photo.status === "pending" && (
                  <span className="inline-block rounded-full bg-sun-tint px-2 py-0.5 font-semibold text-sun-deep">
                    {strings.photos.pending}
                  </span>
                )}
                {photo.status === "rejected" && (
                  <span className="inline-block rounded-full bg-alert-tint px-2 py-0.5 font-semibold text-alert">
                    {strings.photos.rejected}
                  </span>
                )}
                {isOwner && photo.status === "approved" && (
                  <label className="flex min-h-10 cursor-pointer items-center gap-2 font-bold text-ink">
                    <input
                      type="checkbox"
                      checked={photo.shared_with_guests}
                      onChange={(e) => {
                        toggleShared(photo, e.target.checked);
                      }}
                      className="ot-check"
                    />
                    {strings.photos.shareToggle}
                  </label>
                )}
                {isOwner && photo.status === "approved" && photo.shared_with_guests && groups.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setAudienceFor(photo)}
                    className="block text-start font-semibold text-sea underline"
                  >
                    {photo.audience.length > 0
                      ? strings.audience.onlyTo.replace("{to}", photo.audience.join(", "))
                      : strings.audience.allGuests}
                  </button>
                )}
                {/* kids: every photo of their own says where it stands - waiting
                    (above), family only, or out to friends; never guessed */}
                {!isOwner && photo.status === "approved" && photo.shared_with_guests && (
                  <span className="inline-block rounded-full bg-sea-tint px-2 py-0.5 font-semibold text-sea">
                    {photo.uploaded_by === member?.id ? strings.photos.sharedWithFriends : strings.photos.shared}
                  </span>
                )}
                {!isOwner && photo.status === "approved" && !photo.shared_with_guests && photo.uploaded_by === member?.id && (
                  <span className="inline-block rounded-full border border-line px-2 py-0.5 font-semibold text-ink-soft">
                    {strings.photos.familyOnly}
                  </span>
                )}
                {isOwner && (
                  <button
                    type="button"
                    onClick={async () => {
                      if (!(await askConfirm(strings.photos.deleteConfirm))) return;
                      setViewing(null);
                      void run(() => deletePhoto(photo));
                    }}
                    className="font-semibold text-alert"
                  >
                    {strings.common.delete}
                  </button>
                )}
    </div>
  );

  return (
    <div className="mx-auto max-w-lg space-y-3.5 px-[18px] pt-[26px] pb-6">
      {/* Photos are added here with the + (straight to the picker) or with an
          update; here they are approved, shared and browsed by place. */}
      <PageHeader
        title={strings.photos.title}
        end={
          isOwnerRole && trip ? (
            <label
              aria-busy={uploading}
              className={`inline-flex min-h-11 items-center gap-1 rounded-full bg-coral px-4 text-[0.9375rem] font-bold text-on-coral ${uploading ? "opacity-70" : "cursor-pointer active:opacity-90"}`}
            >
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={uploading}
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length > 0) void uploadFiles(files);
                }}
              />
              {uploading ? strings.photos.uploading : strings.photos.uploadPill}
            </label>
          ) : undefined
        }
      />
      <SegmentedControl options={VIEWS} value={view} onChange={setView} ariaLabel={strings.albums.tabsLabel} />

      {/* owner approval queue (kid uploads land here - DECISIONS #4) */}
      {isOwner && pending.length > 0 && (
        // a strip that scrolls sideways (decision 84): seven waiting photos
        // used to push the whole grid a few screens down
        <section>
          <h2 className="ot-section">
            {strings.photos.approvalQueue} ({pending.length})
          </h2>
          <ul className="-mx-[18px] flex snap-x snap-mandatory gap-2.5 overflow-x-auto px-[18px] pb-1">
            {pending.map((photo) => (
              <li key={photo.id} className="w-[72%] max-w-[300px] shrink-0 snap-start overflow-hidden rounded-[18px] bg-surface shadow-soft">
                {photo.videoUrl ? (
                  // a parent watches a kid's video before approving it (00099)
                  <VideoFrame
                    poster={photo.url}
                    src={photo.videoUrl}
                    alt={photo.caption ?? ""}
                    className="aspect-[4/3] w-full"
                    mediaClassName="h-full w-full object-contain"
                  />
                ) : photo.url && (
                  // eslint-disable-next-line @next/next/no-img-element -- signed URL
                  <img src={photo.url} alt={photo.caption ?? ""} className="aspect-[4/3] w-full object-cover" />
                )}
                {photo.caption && (
                  <div className="px-2 pt-2">
                    <PhotoCaption text={photo.caption} />
                  </div>
                )}
                {photo.album_id && albumById.get(photo.album_id) && (
                  <p className="px-2 pt-2 text-xs font-semibold text-ink-soft" dir="auto">
                    {strings.albums.inAlbum.replace("{name}", albumById.get(photo.album_id)!.name)}
                  </p>
                )}
                {/* approval and sharing stay two explicit steps, here in one tap */}
                {photo.album_id && albumById.get(photo.album_id)?.shared_with_guests && (
                  <div className="px-2 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        member &&
                        void run(async () => {
                          await approvePhoto(photo.id, member.id);
                          await setPhotoShared(photo.id, true);
                        })
                      }
                      className="w-full rounded-lg bg-sea py-2 text-sm font-bold text-on-sea"
                    >
                      <CheckIcon className="inline-block h-3.5 w-3.5 align-text-bottom" />{" "}
                      {strings.albums.approveShare}
                    </button>
                  </div>
                )}
                <div className="flex gap-2 p-2">
                  <button
                    type="button"
                    onClick={() => member && void run(() => approvePhoto(photo.id, member.id))}
                    className="flex-1 rounded-lg bg-sea py-2 text-sm font-bold text-on-sea"
                  >
                    <CheckIcon className="inline-block h-3.5 w-3.5 align-text-bottom" />{" "}
                    {strings.photos.approve}
                  </button>
                  <button
                    type="button"
                    onClick={() => member && void run(() => rejectPhoto(photo.id, member.id))}
                    className="flex-1 rounded-lg bg-alert-tint py-2 text-sm font-bold text-alert"
                  >
                    <CloseIcon className="inline-block h-3.5 w-3.5 align-text-bottom" />{" "}
                    {strings.photos.reject}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {loadFailed ? (
        <LoadFailed onRetry={retryLoad} />
      ) : view === "albums" && trip && member && member.role !== "guest" ? (
        <AlbumsView
          tripId={trip.id}
          memberId={member.id}
          role={member.role}
          // a parent's album shows pending photos too (marked); rejected never
          photos={albumPhotos}
          initialAlbumId={initialAlbum}
          // the numbers are under the photo in an album, not over it
          tile={(photo) => <PhotoTile photo={photo} badge={NO_BADGE} onOpen={() => setViewing(photo)} />}
          stats={albumStats}
          onUpload={uploadForAlbum}
          onPhotosChanged={async () => {
            await refresh(trip.id);
          }}
          onDeletePhoto={(photo) => deletePhoto(photo)}
          onToast={showToast}
        />
      ) : visible.length === 0 && pending.filter((p) => p.album_id === null).length === 0 ? (
        <div className="space-y-4 rounded-card bg-surface p-8 text-center shadow-card">
          <p className="text-sm text-ink-soft">{strings.photos.empty}</p>
          {/* the first upload, where the eye already is (UX review 24/11/2026);
              the + in the bar does the same */}
          {isOwnerRole && (
            <label
              aria-busy={uploading}
              className={`inline-flex min-h-11 items-center justify-center rounded-xl bg-sea px-5 text-sm font-semibold text-on-sea ${uploading ? "opacity-70" : "cursor-pointer active:opacity-90"}`}
            >
              <input
                type="file"
                accept="image/*"
                multiple
                disabled={uploading}
                className="sr-only"
                onChange={(e) => {
                  const files = Array.from(e.target.files ?? []);
                  e.target.value = "";
                  if (files.length > 0) void uploadFiles(files);
                }}
              />
              {uploading ? strings.photos.uploading : strings.photos.uploadFirst}
            </label>
          )}
        </div>
      ) : (
        <PlaceSections
          groups={orderedGroups}
          tile={(photo) => (
            // iOS Photos grid (decision 84): the photo, its counts, and for a
            // parent the share check in the corner - one tap shares or
            // unshares, as the checkbox under each photo did. Text, groups,
            // date and delete are in the viewer.
            <li key={photo.id} className="relative">
              <PhotoTile photo={photo} badge={feedback.photoBadge(photo.id)} onOpen={() => setViewing(photo)} />
              {isOwner && photo.status === "approved" && (
                <button
                  type="button"
                  aria-pressed={photo.shared_with_guests}
                  aria-label={photo.shared_with_guests ? strings.photos.sharedOn : strings.photos.sharedOff}
                  onClick={() => toggleShared(photo, !photo.shared_with_guests)}
                  // a labelled tag, not a bare circle (Hadar 30/11/2026: the
                  // check was unclear, and an empty circle read as "play")
                  className="absolute end-0 top-0 flex min-h-11 items-start p-1.5"
                >
                  <span
                    className={`flex h-7 items-center gap-1 rounded-full px-2.5 text-[0.75rem] font-semibold shadow-[0_1px_3px_rgba(0,0,0,0.35)] ${
                      photo.shared_with_guests ? "bg-green text-on-green" : "bg-black/60 text-white"
                    }`}
                  >
                    {photo.shared_with_guests && <CheckIcon className="h-3.5 w-3.5" strokeWidth={3} />}
                    {photo.shared_with_guests ? strings.photos.shareChipOn : strings.photos.shareChipOff}
                  </span>
                </button>
              )}
              {photo.status !== "approved" && (
                <span
                  className={`pointer-events-none absolute end-1.5 bottom-1.5 rounded-full px-2 py-0.5 text-[0.75rem] font-semibold ${
                    photo.status === "pending" ? "bg-sun-tint text-sun-deep" : "bg-alert-tint text-alert"
                  }`}
                >
                  {photo.status === "pending" ? strings.photos.pending : strings.photos.rejected}
                </span>
              )}
            </li>
          )}
        />
      )}

      {/* Google Photos: owner imports, family (owner + kids) views */}
      {trip && view === "places" && (
        <div className="border-t border-hairline pt-4">
          <GooglePhotosSection tripId={trip.id} isOwner={isOwner} />
        </div>
      )}

      {audienceFor && (
        <AudienceSheet
          groups={groups}
          value={audienceFor.audience}
          onClose={() => setAudienceFor(null)}
          onSave={async (audience) => {
            const id = audienceFor.id;
            setAudienceFor(null);
            try {
              await setPhotoAudience(id, audience);
              setPhotos((prev) => prev.map((x) => (x.id === id ? { ...x, audience } : x)));
              showToast(strings.audience.saved);
            } catch {
              showToast(strings.common.error);
            }
          }}
        />
      )}
      {viewing && trip && member && (
        <PhotoView
          photo={{
            ...viewing,
            // the current row, so "0 ראו" follows the share toggle (00085)
            sharedWithGuests: photos.some((p) => p.id === viewing.id && p.status === "approved" && p.shared_with_guests),
          }}
          {...neighbours(orderedGroups.flatMap((g) => g.photos), viewing.id, setViewing)}
          manage={manageOf(photos.find((p) => p.id === viewing.id) ?? viewing)}
          nextNew={
            nextNewPhoto ? { count: newIds.filter((id) => id !== viewing.id).length, onOpen: () => setViewing(nextNewPhoto) } : undefined
          }
          tripId={trip.id}
          member={member}
          members={feedback.members}
          reactions={feedback.reactions}
          comments={feedback.comments}
          onChanged={() => void feedback.reload()}
          onToast={showToast}
          onClose={() => setViewing(null)}
          storyFeedback={<StoryFeedbackLink badge={feedback.storyBadge(viewing.id)} inSheet />}
          onChangeDate={
            isOwner
              ? async (date) => {
                  const id = viewing.id;
                  try {
                    await setPhotoDate(id, date);
                    setPhotos((prev) => prev.map((x) => (x.id === id ? { ...x, taken_on: date } : x)));
                    setViewing((v) => (v && v.id === id ? { ...v, taken_on: date } : v));
                    showToast(strings.photos.dateSaved);
                  } catch {
                    showToast(strings.common.error);
                    throw new Error("photo date failed");
                  }
                }
              : undefined
          }
        />
      )}
      <CaptionSheet
        open={captionFor !== null}
        title={strings.photos.textTitle}
        previewUrl={captionFor?.url}
        initial={captionFor?.caption ?? ""}
        draft={member && captionFor ? { memberId: member.id, scope: draftScopes.caption(captionFor.id) } : undefined}
        submitLabel={strings.common.save}
        onClose={() => setCaptionFor(null)}
        onSubmit={async (text) => {
          if (!captionFor) return;
          const id = captionFor.id;
          const backToApproval =
            member?.role === "kid" && captionFor.status === "approved" && (text.trim() || null) !== captionFor.caption;
          setCaptionFor(null);
          try {
            await updatePhotoCaption(id, text);
            const caption = text.trim() || null;
            setPhotos((prev) =>
              prev.map((x) => (x.id === id ? { ...x, caption, ...(backToApproval ? { status: "pending" as const } : {}) } : x))
            );
            showToast(backToApproval ? strings.editText.backToApproval : strings.photos.textSaved);
          } catch {
            showToast(strings.common.error);
          }
        }}
      />
      {isOwnerRole && trip && view === "places" && (
        <FabPicker label={strings.photos.upload} accept="image/*" multiple busy={uploading} onFiles={(files) => void uploadFiles(files)} />
      )}
      <Toast message={toast} />
      {undoToast}
    </div>
  );
}

const NO_BADGE: FeedbackBadge = { comments: 0, likes: 0, isNew: false };

/** The viewer's way to the photo before and after, in the grid's order. */
function neighbours<P extends { id: string }>(list: P[], id: string, open: (p: P) => void) {
  const i = list.findIndex((p) => p.id === id);
  if (i === -1) return {};
  return {
    position: { index: i, total: list.length },
    onPrev: i > 0 ? () => open(list[i - 1]) : undefined,
    onNext: i < list.length - 1 ? () => open(list[i + 1]) : undefined,
  };
}

/** A photo in the grid: tap to open it with its likes and comments (00077),
 *  counted over the picture with "new" for what came since I last looked. */
function PhotoTile({
  photo,
  badge,
  onOpen,
}: {
  photo: { id: string; url: string | null; caption: string | null; videoUrl?: string | null; thumbUrl?: string | null };
  badge: FeedbackBadge;
  onOpen: () => void;
}) {
  const eager = useContext(EagerTiles).has(photo.id);
  if (!photo.url) return null;
  return (
    <button type="button" onClick={onOpen} aria-label={strings.photos.open} className="relative block w-full active:opacity-80">
      <SignedImg
        photoId={photo.id}
        src={photo.thumbUrl ?? photo.url}
        thumb={Boolean(photo.thumbUrl)}
        alt={photo.caption ?? ""}
        loading={eager ? "eager" : "lazy"}
        className="aspect-square w-full bg-surface-2 object-cover"
      />
      {photo.videoUrl && <VideoBadge className="absolute start-1.5 top-1.5" />}
      <span className="absolute bottom-1.5 start-1.5">
        <FeedbackCount overlay comments={badge.comments} likes={badge.likes} isNew={badge.isNew} />
      </span>
    </button>
  );
}

/** The photo is in an update and people wrote there: how much, and a tap to
 *  read it on the update. */
function StoryFeedbackLink({
  badge,
  inSheet = false,
}: {
  badge: (FeedbackBadge & { postId: string }) | null;
  /** in the photo sheet: says where the tap goes */
  inSheet?: boolean;
}) {
  if (!badge) return null;
  return (
    <Link
      href={`/stories#feedback-${badge.postId}`}
      aria-label={strings.feedback.onStoryLabel}
      // flex, not block: a block around the inline-flex counts sat it on the
      // text baseline, off-centre in the pill
      className="flex w-fit items-center gap-1.5 rounded-full bg-sv-paper px-2.5 py-1 leading-none"
    >
      <FeedbackCount
        comments={badge.comments}
        likes={badge.likes}
        isNew={badge.isNew}
        suffix={strings.feedback.onStory}
      />
      {inSheet && <span className="text-xs font-bold text-sea">{strings.feedback.toStory}</span>}
    </Link>
  );
}
