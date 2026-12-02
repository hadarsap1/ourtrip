"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Sheet } from "@/components/Sheet";
import { Toast } from "@/components/Toast";
import { getActiveTrip, listMembers } from "@/lib/data/trip";
import {
  declineJoinRequest,
  getJoinToken,
  inviteGuest,
  sendGuestLoginLink,
  inviteMany,
  listAllowlist,
  listJoinRequests,
  revokeGuest,
  setGuestLabels,
  setMemberKidNames,
  type BulkInviteResult,
  type GuestAllowlistRow,
  type JoinRequestRow,
} from "@/lib/data/guests";
import { approvedShareText, joinShareText, joinUrl, type ApprovedGuest } from "@/lib/guestJoin";
import { useMember } from "@/lib/useMember";
import { normalizeLabels, parseGuestList } from "@/lib/guestBulk";
import { shareToWhatsApp } from "@/lib/share";
import { withTimeout } from "@/lib/offline/network";
import { formatDate } from "@/lib/format";
import { ChevronForwardIcon, ClipboardIcon, EyeIcon, MailIcon, ShareIcon, UsersIcon } from "@/components/icons";
import Link from "next/link";
import { askConfirm } from "@/components/ConfirmSheet";
import { KidTag } from "@/components/KidTag";
import { KidNamesField } from "@/components/guests/KidNamesField";
import { normalizeKidNames } from "@/lib/kidTag";
import { strings } from "@/lib/strings";
import { ScreenSkeleton } from "@/components/ui/Skeleton";
import type { Member, Trip } from "@/lib/types";

type Group = { label: string | null; rows: GuestAllowlistRow[] };

// The first load gets one time limit as a whole. Each request already has its
// own (lib/supabase.ts), but after a phone sat idle for hours every call first
// waits on the token refresh, with its own retries, so the loader stayed up
// for a minute and then showed empty lists, which read as "nobody asked"
// (Hadar's iPhone, 27/10/2026: nothing reached the server for ~2 minutes).
const LOAD_LIMIT_MS = 15_000;

/** Labelled groups first (alphabetical), the unlabelled ones last. A guest
 *  in several groups is listed under each of them. */
function groupByLabel(rows: GuestAllowlistRow[]): Group[] {
  const map = new Map<string | null, GuestAllowlistRow[]>();
  for (const row of rows) {
    for (const key of row.labels.length > 0 ? row.labels : [null]) {
      map.set(key, [...(map.get(key) ?? []), row]);
    }
  }
  return [...map.entries()]
    .sort(([a], [b]) => (a === null ? 1 : b === null ? -1 : a.localeCompare(b, "he")))
    .map(([label, groupRows]) => ({ label, rows: groupRows }));
}

export function GuestsAdminScreen() {
  const [trip, setTrip] = useState<Trip | null>(null);
  const [allowlist, setAllowlist] = useState<GuestAllowlistRow[]>([]);
  const [members, setMembers] = useState<Member[]>([]);
  const [requests, setRequests] = useState<JoinRequestRow[]>([]);
  // approving join requests: which groups they go into (one request, or all)
  const [approveFor, setApproveFor] = useState<JoinRequestRow | "all" | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [approving, setApproving] = useState<string | null>(null);
  // sign-in links guest-invite could not email (no RESEND_API_KEY, or Resend
  // failed): the parent sends them, or the approved guest never hears a thing
  const [unsent, setUnsent] = useState<ApprovedGuest[] | null>(null);
  // the unsent links are sign-in links for guests already in, not approvals
  const [unsentLogin, setUnsentLogin] = useState(false);
  // every one of them was emailed: WhatsApp is optional (DECISIONS #73)
  const [unsentEmailed, setUnsentEmailed] = useState(false);
  const { member } = useMember();
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [sheet, setSheet] = useState<"invite" | "bulk" | null>(null);
  const [labelFor, setLabelFor] = useState<GuestAllowlistRow | null>(null);
  const [detailFor, setDetailFor] = useState<GuestAllowlistRow | null>(null);
  const [kidsFor, setKidsFor] = useState<Member | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const refresh = useCallback(async (tripId: string) => {
    const [rows, tripMembers, pending] = await Promise.all([
      listAllowlist(tripId),
      listMembers(tripId),
      listJoinRequests(tripId),
    ]);
    setAllowlist(rows);
    setMembers(tripMembers);
    setRequests(pending);
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const activeTrip = await withTimeout(getActiveTrip(), LOAD_LIMIT_MS);
        if (cancelled || !activeTrip) return;
        setTrip(activeTrip);
        const [joinToken] = await withTimeout(
          Promise.all([getJoinToken(activeTrip.id), refresh(activeTrip.id)]),
          LOAD_LIMIT_MS
        );
        if (!cancelled) setToken(joinToken);
      } catch {
        if (!cancelled) setLoadFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [refresh]);

  const groups = useMemo(() => groupByLabel(allowlist), [allowlist]);
  const knownLabels = useMemo(
    () => [...new Set(allowlist.flatMap((r) => r.labels))],
    [allowlist]
  );
  const memberOf = (email: string) => members.find((m) => m.email?.toLowerCase() === email.toLowerCase()) ?? null;

  const link = token ? joinUrl(window.location.origin, token) : null;

  async function approve(request: JoinRequestRow, labels: string[]) {
    if (approving || !trip) return;
    setApproving(request.id);
    try {
      // the same call as a manual invite; the allowlist trigger closes the request
      const { link, emailed, already } = await inviteGuest(request.email, request.display_name, labels);
      if (already) {
        // approved a moment ago (another tap or window): no second email
        showToast(strings.guests.alreadyApproved);
        await refresh(trip.id);
        return;
      }
      // emailed or not, WhatsApp stays one tap away (DECISIONS #73)
      setUnsentEmailed(emailed);
      setUnsent([{ name: request.display_name, email: request.email, link, viaGoogle: request.auth_user_id !== null }]);
      await refresh(trip.id);
    } catch {
      showToast(strings.common.error);
    } finally {
      setApproving(null);
    }
  }

  // "Approve all" takes only requests whose address Google proved. A typed
  // address proves nothing about who is asking, so those are approved one by
  // one, where the address is read (QA 15/11/2026).
  const proven = requests.filter((r) => r.auth_user_id !== null);

  async function approveAll(labels: string[]) {
    if (approving || !trip || proven.length === 0) return;
    setApproving("all");
    try {
      const batch = proven;
      const results = await inviteMany(
        batch.map((r) => ({ name: r.display_name, email: r.email })),
        labels,
        () => {}
      );
      showToast(
        strings.guests.approvedAll
          .replace("{ok}", String(results.filter((r) => r.ok).length))
          .replace("{total}", String(results.length))
      );
      // inviteMany keeps the order it was given, so each result pairs with its request
      // all of them, emailed or not: WhatsApp stays one tap away (DECISIONS #73)
      const approvedNow = results.flatMap((r, i) =>
        r.ok && r.link && !r.already
          ? [{ name: r.name, email: r.email, link: r.link, viaGoogle: batch[i]?.auth_user_id != null }]
          : []
      );
      if (approvedNow.length > 0) {
        setUnsentEmailed(results.every((r) => !r.ok || r.already || r.emailed));
        setUnsent(approvedNow);
      }
      const typed = requests.length - batch.length;
      if (typed > 0) showToast(strings.guests.approveAllSkipped.replace("{n}", String(typed)));
      await refresh(trip.id);
    } catch {
      showToast(strings.common.error);
    } finally {
      setApproving(null);
    }
  }

  async function decline(request: JoinRequestRow) {
    if (!trip || !member || !(await askConfirm(strings.guests.declineConfirm))) return;
    try {
      await declineJoinRequest(request.id, member.id);
      showToast(strings.guests.declined);
      await refresh(trip.id);
    } catch {
      showToast(strings.common.error);
    }
  }

  const closeAndRefresh = () => {
    setSheet(null);
    if (trip) void refresh(trip.id).catch(() => {});
  };

  if (loading) {
    // the static skeleton every other screen shows, not a line of text
    return <ScreenSkeleton variant="list" />;
  }

  // Empty lists here would read as "nobody asked to join". A reload also
  // starts a fresh Supabase client, which a retry in place would not.
  if (loadFailed) {
    return (
      <div className="mx-auto max-w-lg space-y-4 px-4 pt-8 text-center">
        <p className="text-ink-soft">{strings.guests.loadFailed}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="w-full rounded-2xl bg-surface py-3 text-sm font-medium text-ink-soft shadow-soft ot-press"
        >
          {strings.common.retry}
        </button>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pt-4 pb-8">
      <h1 className="ot-title">{strings.guests.title}</h1>

      <Link
        href="/guests/activity"
        className="flex items-center gap-3 rounded-2xl bg-surface px-4 py-3 shadow-soft ot-press"
      >
        <EyeIcon className="h-5 w-5 shrink-0 text-sea" />
        <span className="min-w-0 flex-1">
          <span className="block font-bold text-ink">{strings.guests.activityLink}</span>
          <span className="block text-sm text-ink-soft">{strings.guests.activityLinkHint}</span>
        </span>
        <ChevronForwardIcon className="h-4 w-4 shrink-0 text-ink-faint" />
      </Link>

      {link && (
        <section className="space-y-3 rounded-2xl bg-surface p-4 shadow-sm shadow-soft">
          <h2 className="font-bold text-ink">{strings.guests.joinTitle}</h2>
          <p className="text-sm text-ink-soft">{strings.guests.joinHint}</p>
          <p className="truncate rounded-xl bg-paper-deep px-3 py-2 text-xs text-ink-soft" dir="ltr">
            {link}
          </p>
          {/* share gets its own row: three buttons in one row clipped its label at 390px.
              No "new link" button: the link is printed on stickers (Hadar 20/10/2026)
              and must not change by a tap. If it ever leaks, reset it in the SQL
              editor: update guest_join_links set token = guest_join_new_token(). */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => void shareToWhatsApp(joinShareText(link))}
              className="col-span-2 flex items-center justify-center gap-1.5 rounded-xl bg-sea py-3 font-semibold text-on-sea hover:bg-sea-deep"
            >
              <ShareIcon className="h-4 w-4" />
              {strings.guests.joinShare}
            </button>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard
                  .writeText(link)
                  .then(() => showToast(strings.guests.copied))
                  .catch(() => {});
              }}
              className="col-span-2 rounded-xl px-3 py-2.5 text-sm font-semibold text-ink-soft bg-track ot-press"
            >
              <ClipboardIcon className="inline-block h-4 w-4 align-text-bottom" /> {strings.guests.joinCopy}
            </button>
          </div>
        </section>
      )}

      {requests.length > 0 && (
        <section className="space-y-2">
          <h2 className="flex items-baseline justify-between px-0.5">
            <span className="ot-kicker">
              {strings.guests.requestsTitle.replace("{n}", String(requests.length))}
            </span>
            {proven.length > 1 && (
              <button
                type="button"
                disabled={approving !== null}
                onClick={() => setApproveFor("all")}
                className="text-sm font-semibold text-sea disabled:opacity-60"
              >
                {(proven.length === requests.length ? strings.guests.approveAll : strings.guests.approveAllProven).replace(
                  "{n}",
                  String(proven.length)
                )}
              </button>
            )}
          </h2>
          <ul className="space-y-2">
            {requests.map((request) => (
              <li
                key={request.id}
                className="flex items-center justify-between gap-2 rounded-2xl border border-sea/40 bg-sea-tint px-4 py-3"
              >
                <span className="min-w-0">
                  <span className="block truncate font-semibold text-ink">
                    {request.display_name}
                    <KidTag names={request.kid_names} />
                  </span>
                  <span className="block truncate text-sm text-ink-soft" dir="ltr">
                    {request.email}
                  </span>
                  <span className="text-xs text-ink-soft">
                    {request.auth_user_id ? strings.guests.viaGoogle : strings.guests.viaEmail}
                    {" · "}
                    <span dir="ltr">{formatDate(request.requested_at.slice(0, 10))}</span>
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-stretch gap-1">
                  <button
                    type="button"
                    disabled={approving !== null}
                    onClick={() => setApproveFor(request)}
                    className="rounded-lg bg-sea px-3 py-1.5 text-sm font-semibold text-on-sea disabled:opacity-60"
                  >
                    {approving === request.id ? strings.guests.approving : strings.guests.approve}
                  </button>
                  <button
                    type="button"
                    disabled={approving !== null}
                    onClick={() => void decline(request)}
                    className="rounded-lg bg-paper-deep px-3 py-1 text-xs font-semibold text-ink-soft disabled:opacity-60"
                  >
                    {strings.guests.decline}
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <h2 className="ot-kicker px-0.5">{strings.guests.manualTitle}</h2>
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setSheet("invite")}
          className="rounded-2xl bg-sea py-3 font-semibold text-on-sea shadow hover:bg-sea-deep"
        >
          <MailIcon className="inline-block h-4 w-4 align-text-bottom" /> {strings.guests.invite}
        </button>
        <button
          type="button"
          onClick={() => setSheet("bulk")}
          className="rounded-2xl py-3 font-semibold bg-green-soft text-green ot-press"
        >
          <UsersIcon className="inline-block h-4 w-4 align-text-bottom" /> {strings.guests.bulkInvite}
        </button>
      </div>

      {allowlist.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line bg-surface p-6 text-center text-sm text-ink-soft">
          {strings.guests.empty}
        </p>
      ) : (
        groups.map((group) => (
          <section key={group.label ?? "-"} className="space-y-2">
            <h2 className="flex items-baseline justify-between px-0.5">
              <span className="ot-kicker">{group.label ?? strings.guests.noLabel}</span>
              <span className="text-xs text-ink-soft">
                {strings.guests.groupCount.replace("{n}", String(group.rows.length))}
              </span>
            </h2>
            <ul className="space-y-2">
              {group.rows.map((row) => {
                const revoked = row.revoked_at !== null;
                const guest = memberOf(row.email);
                return (
                  <li key={row.email}>
                    <button
                      type="button"
                      onClick={() => setDetailFor(row)}
                      className="flex w-full items-center gap-2 rounded-2xl bg-surface px-4 py-3 text-start shadow-sm shadow-soft ot-press"
                    >
                      <span className="min-w-0 flex-1">
                        {guest ? (
                          <span className="block truncate font-semibold text-ink">
                            {guest.display_name}
                            <KidTag names={guest.kid_names} />
                          </span>
                        ) : (
                          <span className="block truncate text-ink-soft" dir="ltr">
                            {row.email}
                          </span>
                        )}
                      </span>
                      {revoked ? (
                        <span className="shrink-0 text-xs font-semibold text-alert">
                          {strings.guests.revoked}
                        </span>
                      ) : (
                        !guest && (
                          <span className="shrink-0 text-xs text-ink-soft">
                            {strings.guests.notSignedIn}
                          </span>
                        )
                      )}
                      <ChevronForwardIcon className="h-3.5 w-3.5 shrink-0 text-line" />
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        ))
      )}

      {sheet === "invite" && (
        <InviteSheet knownLabels={knownLabels} onClose={closeAndRefresh} onToast={showToast} />
      )}
      {sheet === "bulk" && (
        <BulkInviteSheet knownLabels={knownLabels} onClose={closeAndRefresh} onToast={showToast} />
      )}
      {approveFor && (
        <ApproveSheet
          title={
            approveFor === "all"
              ? (proven.length === requests.length ? strings.guests.approveAll : strings.guests.approveAllProven).replace(
                  "{n}",
                  String(proven.length)
                )
              : approveFor.display_name
          }
          knownLabels={knownLabels}
          onClose={() => setApproveFor(null)}
          onApprove={(labels) => {
            const target = approveFor;
            setApproveFor(null);
            void (target === "all" ? approveAll(labels) : approve(target, labels));
          }}
        />
      )}
      {unsent && (
        <UnsentLinksSheet
          links={unsent}
          login={unsentLogin}
          emailed={unsentEmailed}
          onClose={() => {
            setUnsent(null);
            setUnsentLogin(false);
            setUnsentEmailed(false);
          }}
          onToast={showToast}
        />
      )}
      {detailFor && (
        <GuestSheet
          row={detailFor}
          guest={memberOf(detailFor.email)}
          onClose={() => setDetailFor(null)}
          onEditLabels={() => {
            setDetailFor(null);
            setLabelFor(detailFor);
          }}
          onEditKids={(guest) => {
            setDetailFor(null);
            setKidsFor(guest);
          }}
          onReinvite={async () => {
            const row = detailFor;
            const name = memberOf(row.email)?.display_name ?? row.email;
            setDetailFor(null);
            try {
              // guest-invite clears revoked_at and keeps the guest's groups
              const { link, emailed } = await inviteGuest(row.email, name);
              setUnsentEmailed(emailed);
              setUnsent([{ name, email: row.email, link, viaGoogle: memberOf(row.email)?.auth_user_id != null }]);
              if (trip) await refresh(trip.id);
            } catch {
              showToast(strings.common.error);
            }
          }}
          onSendLoginLink={async () => {
            const row = detailFor;
            const name = memberOf(row.email)?.display_name ?? row.email;
            setDetailFor(null);
            try {
              const { link, emailed } = await sendGuestLoginLink(row.email, name);
              // emailed or not, WhatsApp stays one tap away, as after approval (DECISIONS #73)
              setUnsentLogin(true);
              setUnsentEmailed(emailed);
              setUnsent([{ name, email: row.email, link, viaGoogle: memberOf(row.email)?.auth_user_id != null }]);
            } catch {
              showToast(strings.common.error);
            }
          }}
          onRevoke={async () => {
            if (!(await askConfirm(strings.guests.revokeConfirm))) return;
            setDetailFor(null);
            void revokeGuest(detailFor.trip_id, detailFor.email)
              .then(() => trip && refresh(trip.id))
              .catch(() => showToast(strings.common.error));
          }}
        />
      )}
      {labelFor && trip && (
        <LabelSheet
          row={labelFor}
          knownLabels={knownLabels}
          onClose={() => setLabelFor(null)}
          onSave={async (labels) => {
            try {
              await setGuestLabels(trip.id, labelFor.email, labels);
              setLabelFor(null);
              showToast(strings.guests.labelSaved);
              await refresh(trip.id);
            } catch {
              showToast(strings.common.error);
            }
          }}
        />
      )}

      {kidsFor && trip && (
        <KidNamesSheet
          guest={kidsFor}
          onClose={() => setKidsFor(null)}
          onSave={async (kidNames) => {
            try {
              await setMemberKidNames(kidsFor.id, kidNames);
              setKidsFor(null);
              showToast(strings.kidTag.saved);
              await refresh(trip.id);
            } catch {
              showToast(strings.common.error);
            }
          }}
        />
      )}

      <Toast message={toast} />
    </div>
  );
}

/** A parent sets the kids a guest is the parent of (00067). */
function KidNamesSheet({
  guest,
  onClose,
  onSave,
}: {
  guest: Member;
  onClose: () => void;
  onSave: (kidNames: string[]) => Promise<void>;
}) {
  const [names, setNames] = useState<string[]>(guest.kid_names ?? []);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open onClose={onClose} title={strings.kidTag.sheetTitle}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          void onSave(normalizeKidNames(names)).finally(() => setBusy(false));
        }}
        className="space-y-4"
      >
        <p className="truncate text-sm font-semibold text-ink">{guest.display_name}</p>
        <KidNamesField id="guest-kids" value={names} onChange={setNames} showHint={false} />
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea disabled:opacity-60"
        >
          {strings.guests.save}
        </button>
      </form>
    </Sheet>
  );
}

/** Any number of groups: one tap on a suggestion or a known group, or type a
 *  new one (a class has its own name). */
function LabelField({
  id,
  value,
  onChange,
  knownLabels,
}: {
  id: string;
  value: string[];
  onChange: (value: string[]) => void;
  knownLabels: string[];
}) {
  const [draft, setDraft] = useState("");
  const suggestions = [...new Set([...strings.guests.labelSuggestions, ...knownLabels, ...value])];
  const toggle = (label: string) =>
    onChange(value.includes(label) ? value.filter((l) => l !== label) : [...value, label]);
  const addDraft = () => {
    const [label] = normalizeLabels([draft]);
    if (label && !value.includes(label)) onChange([...value, label]);
    setDraft("");
  };
  return (
    <div>
      <p className="mb-1 text-sm font-medium text-ink-soft">{strings.guests.label}</p>
      <p className="mb-2 text-xs text-ink-soft">{strings.guests.labelHint}</p>
      <div className="flex flex-wrap gap-1.5">
        {suggestions.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => toggle(s)}
            aria-pressed={value.includes(s)}
            className={`rounded-full border px-3 py-1 text-sm ${
              value.includes(s) ? "border-sea bg-sea-tint text-sea-deep" : "border-line bg-surface text-ink-soft"
            }`}
          >
            {value.includes(s) && "✓ "}
            {s}
          </button>
        ))}
      </div>
      <div className="mt-2 flex gap-2">
        <input
          id={id}
          type="text"
          maxLength={40}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              addDraft();
            }
          }}
          // a typed group counts even if the parent goes straight to send
          onBlur={addDraft}
          aria-label={strings.guests.newLabel}
          placeholder={strings.guests.newLabel}
          className="min-w-0 flex-1 rounded-xl border border-line px-3 py-2.5 text-base focus:border-sea focus:outline-none"
        />
        <button
          type="button"
          onClick={addDraft}
          disabled={!draft.trim()}
          className="shrink-0 rounded-xl px-4 text-sm font-semibold disabled:opacity-50 bg-green-soft text-green ot-press"
        >
          {strings.guests.addLabel}
        </button>
      </div>
    </div>
  );
}

function InviteSheet({
  knownLabels,
  onClose,
  onToast,
}: {
  knownLabels: string[];
  onClose: () => void;
  onToast: (message: string) => void;
}) {
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [labels, setLabels] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ link: string; emailed: boolean } | null>(null);

  async function handleInvite(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    try {
      setResult(await inviteGuest(email.trim(), name.trim(), normalizeLabels(labels)));
    } catch {
      onToast(strings.common.error);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Sheet open onClose={onClose} title={strings.guests.invite}>
      {result ? (
        <div className="space-y-4">
          <p className="text-center text-sm font-medium text-ink-soft">
            {result.emailed ? strings.guests.emailed : strings.guests.linkReady}
          </p>
          <p className="break-all rounded-xl bg-paper-deep p-3 text-xs text-ink-soft" dir="ltr">
            {result.link}
          </p>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                .writeText(result.link)
                .then(() => onToast(strings.guests.copied))
                .catch(() => {});
            }}
            className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea"
          >
            <ClipboardIcon className="inline-block h-4 w-4 align-text-bottom" />{" "}
            {strings.guests.copyLink}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl py-3 font-semibold text-ink-soft bg-track ot-press"
          >
            {strings.common.close}
          </button>
        </div>
      ) : (
        <form onSubmit={(e) => void handleInvite(e)} className="space-y-4">
          <div>
            <label htmlFor="guest-name" className="mb-1 block text-sm font-medium text-ink-soft">
              {strings.guests.name}
            </label>
            <input
              id="guest-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-line px-3 py-2.5 text-base focus:border-sea focus:outline-none"
            />
          </div>
          <div>
            <label htmlFor="guest-email" className="mb-1 block text-sm font-medium text-ink-soft">
              {strings.guests.email}
            </label>
            <input
              id="guest-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-line px-3 py-2.5 text-base focus:border-sea focus:outline-none"
              dir="ltr"
            />
          </div>
          <LabelField id="guest-label" value={labels} onChange={setLabels} knownLabels={knownLabels} />
          <button
            type="submit"
            disabled={busy}
            className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea hover:bg-sea-deep disabled:opacity-60"
          >
            {strings.guests.send}
          </button>
        </form>
      )}
    </Sheet>
  );
}

function BulkInviteSheet({
  knownLabels,
  onClose,
  onToast,
}: {
  knownLabels: string[];
  onClose: () => void;
  onToast: (message: string) => void;
}) {
  const [text, setText] = useState("");
  const [labels, setLabels] = useState<string[]>([]);
  const [progress, setProgress] = useState<number | null>(null);
  const [results, setResults] = useState<BulkInviteResult[] | null>(null);
  const parsed = useMemo(() => parseGuestList(text), [text]);

  async function handleSend() {
    if (parsed.guests.length === 0 || progress !== null) return;
    setProgress(0);
    const out = await inviteMany(parsed.guests, normalizeLabels(labels), setProgress);
    setResults(out);
    setProgress(null);
  }

  if (results) {
    const ok = results.filter((r) => r.ok);
    const failed = results.filter((r) => !r.ok);
    const unsent = ok.filter((r) => !r.emailed && r.link);
    return (
      <Sheet open onClose={onClose} title={strings.guests.bulkInvite}>
        <div className="space-y-4">
          <p className="text-center font-semibold text-ink">
            {strings.guests.bulkDone
              .replace("{ok}", String(ok.length))
              .replace("{total}", String(results.length))}
          </p>
          {failed.length > 0 && (
            <div className="rounded-xl bg-alert-tint p-3 text-sm text-alert">
              <p className="font-semibold">{strings.guests.bulkFailed}</p>
              <ul className="mt-1" dir="ltr">
                {failed.map((r) => (
                  <li key={r.email}>{r.email}</li>
                ))}
              </ul>
            </div>
          )}
          {unsent.length > 0 && (
            <div className="space-y-2">
              <p className="text-sm text-ink-soft">{strings.guests.bulkLinksTitle}</p>
              <button
                type="button"
                onClick={() => {
                  const lines = unsent.map((r) => `${r.name}: ${r.link}`).join("\n");
                  void navigator.clipboard
                    .writeText(lines)
                    .then(() => onToast(strings.guests.copied))
                    .catch(() => {});
                }}
                className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea"
              >
                <ClipboardIcon className="inline-block h-4 w-4 align-text-bottom" />{" "}
                {strings.guests.copyAllLinks}
              </button>
            </div>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl py-3 font-semibold text-ink-soft bg-track ot-press"
          >
            {strings.common.close}
          </button>
        </div>
      </Sheet>
    );
  }

  return (
    <Sheet open onClose={progress === null ? onClose : () => {}} title={strings.guests.bulkInvite}>
      <div className="space-y-4">
        <div>
          <label htmlFor="bulk-list" className="mb-1 block text-sm font-medium text-ink-soft">
            {strings.guests.bulkHint}
          </label>
          <textarea
            id="bulk-list"
            rows={7}
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={strings.guests.bulkPlaceholder}
            className="w-full rounded-xl border border-line px-3 py-2.5 text-base focus:border-sea focus:outline-none"
          />
        </div>
        <LabelField id="bulk-label" value={labels} onChange={setLabels} knownLabels={knownLabels} />

        <div className="space-y-1 text-sm" aria-live="polite">
          {parsed.guests.length > 0 && (
            <p className="font-semibold text-success">
              {strings.guests.bulkReady.replace("{n}", String(parsed.guests.length))}
            </p>
          )}
          {parsed.duplicates > 0 && (
            <p className="text-ink-soft">
              {strings.guests.bulkDuplicates.replace("{n}", String(parsed.duplicates))}
            </p>
          )}
          {parsed.invalid.length > 0 && (
            <div className="text-warning">
              <p>{strings.guests.bulkInvalid.replace("{n}", String(parsed.invalid.length))}</p>
              <ul className="list-inside list-disc text-ink-soft">
                {parsed.invalid.slice(0, 5).map((line) => (
                  <li key={line} className="truncate">
                    {line}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {progress !== null && (
            <p className="font-semibold text-ink">
              {strings.guests.bulkProgress
                .replace("{done}", String(progress))
                .replace("{total}", String(parsed.guests.length))}
            </p>
          )}
        </div>

        <button
          type="button"
          onClick={() => void handleSend()}
          disabled={parsed.guests.length === 0 || progress !== null}
          className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea hover:bg-sea-deep disabled:opacity-60"
        >
          {strings.guests.bulkSend.replace("{n}", String(parsed.guests.length))}
        </button>
      </div>
    </Sheet>
  );
}

/** After approval or a sign-in link: one WhatsApp per person, optional when the email went out. */
function UnsentLinksSheet({
  links,
  login = false,
  emailed = false,
  onClose,
  onToast,
}: {
  links: ApprovedGuest[];
  login?: boolean;
  /** every guest here already got the email; WhatsApp is optional */
  emailed?: boolean;
  onClose: () => void;
  onToast: (message: string) => void;
}) {
  const g = strings.guests;
  const title = login
    ? emailed
      ? g.loginLinkEmailed
      : g.loginUnsentTitle
    : emailed
      ? g.emailedTitle
      : g.unsentTitle;
  const body = login
    ? emailed
      ? g.loginEmailedBody
      : g.loginUnsentBody
    : emailed
      ? g.emailedBody
      : g.unsentBody;
  return (
    <Sheet open onClose={onClose} title={title}>
      <div className="space-y-4">
        <p className="text-sm text-ink-soft">{body}</p>
        <ul className="space-y-2">
          {links.map((guest) => (
            <li
              key={guest.link}
              className="flex items-center justify-between gap-2 rounded-2xl bg-surface px-4 py-3 shadow-soft"
            >
              <span className="min-w-0">
                <span className="block truncate font-semibold text-ink">{guest.name}</span>
                {guest.viaGoogle && <span className="text-xs text-ink-soft">{strings.guests.viaGoogleShort}</span>}
              </span>
              <button
                type="button"
                onClick={() => void shareToWhatsApp(approvedShareText(guest, window.location.origin, login))}
                className="flex shrink-0 items-center gap-1.5 rounded-xl bg-sea px-3 py-2 text-sm font-semibold text-on-sea"
              >
                <ShareIcon className="h-4 w-4" /> {strings.guests.joinShare}
              </button>
            </li>
          ))}
        </ul>
        {links.length > 1 && (
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard
                .writeText(links.map((l) => `${l.name}: ${l.link}`).join("\n"))
                .then(() => onToast(strings.guests.copied))
                .catch(() => {});
            }}
            className="w-full rounded-xl py-3 font-semibold text-ink-soft bg-track ot-press"
          >
            <ClipboardIcon className="inline-block h-4 w-4 align-text-bottom" /> {strings.guests.copyAllLinks}
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="w-full rounded-xl py-3 font-semibold text-ink-soft bg-track ot-press"
        >
          {strings.common.close}
        </button>
      </div>
    </Sheet>
  );
}

/** One guest's card: who, since when, groups and kids, and every action.
 *  The list itself stays names only, so a class of 30 reads at a glance. */
function GuestSheet({
  row,
  guest,
  onClose,
  onEditLabels,
  onEditKids,
  onReinvite,
  onSendLoginLink,
  onRevoke,
}: {
  row: GuestAllowlistRow;
  guest: Member | null;
  onClose: () => void;
  onEditLabels: () => void;
  onEditKids: (guest: Member) => void;
  onReinvite: () => void;
  onSendLoginLink: () => void;
  onRevoke: () => void;
}) {
  const revoked = row.revoked_at !== null;
  const kids = guest?.kid_names ?? [];
  return (
    <Sheet open onClose={onClose} title={guest?.display_name ?? row.email}>
      <div className="space-y-4">
        <div className="space-y-1">
          <p className="truncate text-sm text-ink-soft" dir="ltr">
            {row.email}
          </p>
          <p className={`text-xs font-semibold ${revoked ? "text-alert" : "text-success"}`}>
            {revoked
              ? strings.guests.revoked
              : guest
                ? strings.guests.active
                : strings.guests.notSignedIn}
            <span className="ms-1 font-normal text-ink-soft">
              ·{" "}
              {strings.guests.addedOn.replace("{date}", formatDate(row.created_at.slice(0, 10)))}
            </span>
          </p>
        </div>

        <section className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-bold text-ink">{strings.guests.groupsTitle}</h3>
            <button
              type="button"
              onClick={onEditLabels}
              className="rounded-lg bg-paper-deep px-2.5 py-1 text-xs font-semibold text-ink-soft"
            >
              {strings.guests.setLabel}
            </button>
          </div>
          <p className="text-sm text-ink-soft">
            {row.labels.length > 0 ? row.labels.join(" · ") : strings.guests.noLabel}
          </p>
        </section>

        {guest && (
          <section className="space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-ink">{strings.guests.kidsTitle}</h3>
              <button
                type="button"
                onClick={() => onEditKids(guest)}
                className="rounded-lg bg-paper-deep px-2.5 py-1 text-xs font-semibold text-ink-soft"
              >
                {strings.kidTag.edit}
              </button>
            </div>
            <p className="text-sm text-ink-soft">
              {kids.length > 0 ? kids.join(" · ") : strings.guests.none}
            </p>
          </section>
        )}

        {/* lost in the #154 redesign: a removed guest had no way back */}
        {revoked && (
          <button
            type="button"
            onClick={onReinvite}
            className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea"
          >
            {strings.guests.reinvite}
          </button>
        )}
        {/* already in, lost the way back: no re-registering (guest-invite login) */}
        {!revoked && (
          <button
            type="button"
            onClick={onSendLoginLink}
            className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea"
          >
            <MailIcon className="inline-block h-4 w-4 align-text-bottom" /> {strings.guests.sendLoginLink}
          </button>
        )}
        {!revoked && (
          <button
            type="button"
            onClick={onRevoke}
            className="w-full rounded-xl bg-alert-tint py-3 font-semibold text-alert"
          >
            {strings.guests.revoke}
          </button>
        )}
      </div>
    </Sheet>
  );
}

function LabelSheet({
  row,
  knownLabels,
  onClose,
  onSave,
}: {
  row: GuestAllowlistRow;
  knownLabels: string[];
  onClose: () => void;
  onSave: (labels: string[]) => Promise<void>;
}) {
  const [labels, setLabels] = useState<string[]>(row.labels);
  const [busy, setBusy] = useState(false);
  return (
    <Sheet open onClose={onClose} title={strings.guests.setLabel}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (busy) return;
          setBusy(true);
          void onSave(normalizeLabels(labels)).finally(() => setBusy(false));
        }}
        className="space-y-4"
      >
        <p className="truncate text-sm text-ink-soft" dir="ltr">
          {row.email}
        </p>
        <LabelField id="row-label" value={labels} onChange={setLabels} knownLabels={knownLabels} />
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea disabled:opacity-60"
        >
          {strings.guests.save}
        </button>
      </form>
    </Sheet>
  );
}

/** Approving a join request: which groups the guest goes into (00064), then
 *  the same invite as always. No group = everyone-only content. */
function ApproveSheet({
  title,
  knownLabels,
  onClose,
  onApprove,
}: {
  title: string;
  knownLabels: string[];
  onClose: () => void;
  onApprove: (labels: string[]) => void;
}) {
  const [labels, setLabels] = useState<string[]>([]);
  return (
    <Sheet open onClose={onClose} title={title}>
      <div className="space-y-4">
        <LabelField id="approve-label" value={labels} onChange={setLabels} knownLabels={knownLabels} />
        <button
          type="button"
          onClick={() => onApprove(normalizeLabels(labels))}
          className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea"
        >
          {strings.guests.approve}
        </button>
      </div>
    </Sheet>
  );
}
