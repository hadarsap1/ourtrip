"use client";

import { ChevronForwardIcon } from "@/components/icons";
import { useCallback, useEffect, useState } from "react";
import { askConfirm } from "@/components/ConfirmSheet";
import { Sheet } from "@/components/Sheet";
import { Toast } from "@/components/Toast";
import {
  addFriendKid,
  closeFriendChat,
  createFriendCode,
  listFriendLinks,
  openGuestChat,
  removeFriendCode,
  revokeFriend,
  type FriendLink,
} from "@/lib/data/friends";
import { listMyGroups } from "@/lib/data/groups";
import { listAllowlist } from "@/lib/data/guests";
import { listKids } from "@/lib/data/kids";
import { listMembers } from "@/lib/data/trip";
import { friendInvite, friendState, groupFriendLinks, isFriendEmail } from "@/lib/friends";
import { strings } from "@/lib/strings";
import type { Member } from "@/lib/types";

/** Parents: make a friend code, open a chat with a guest already on the trip
 *  (00122), see who is connected, add a chat with another kid, close one
 *  chat, cut a friend off. */
export function FriendsAdmin({
  tripId,
  onChange,
  onOpen,
}: {
  tripId: string;
  onChange: () => void;
  /** open one chat to read it (the row "chat with <kid>" looked tappable and
   *  was not - QA 01/12/2026) */
  onOpen: (linkId: string) => void;
}) {
  const f = strings.friends;
  const [kids, setKids] = useState<Member[]>([]);
  const [groups, setGroups] = useState<string[]>([]);
  const [links, setLinks] = useState<FriendLink[]>([]);
  const [kidId, setKidId] = useState("");
  const [name, setName] = useState("");
  const [picked, setPicked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  // guests who signed in and are on the list now: the ones a chat can open with
  const [guests, setGuests] = useState<Member[]>([]);
  const [guestId, setGuestId] = useState("");
  const [guestKidId, setGuestKidId] = useState("");
  const [invite, setInvite] = useState<{ code: string; kid: string } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  }, []);

  const refresh = useCallback(async () => {
    setLinks(await listFriendLinks(tripId));
  }, [tripId]);

  useEffect(() => {
    let cancelled = false;
    void Promise.all([
      listKids(tripId),
      listMyGroups("owner").catch(() => []),
      listFriendLinks(tripId),
      Promise.all([listMembers(tripId), listAllowlist(tripId)]).catch(() => [[], []] as const),
    ])
      .then(([nextKids, nextGroups, nextLinks, [members, allowlist]]) => {
        if (cancelled) return;
        const live = new Set(allowlist.filter((g) => !g.revoked_at).map((g) => g.email.toLowerCase()));
        setKids(nextKids);
        setGroups(nextGroups);
        setLinks(nextLinks);
        setGuests(
          members.filter(
            (m) =>
              m.role === "guest" &&
              !m.is_preview &&
              !isFriendEmail(m.email) &&
              !!m.email &&
              live.has(m.email.toLowerCase())
          )
        );
      })
      .catch(() => {
        if (!cancelled) showToast(strings.common.error);
      });
    return () => {
      cancelled = true;
    };
  }, [tripId, showToast]);

  const selectedKid = kids.find((k) => k.id === kidId) ?? kids[0] ?? null;
  const guestKid = kids.find((k) => k.id === guestKidId) ?? kids[0] ?? null;
  // a guest who already has an open chat with this kid is not offered again
  const guestChoices = guests.filter(
    (g) => !links.some((l) => l.member_id === g.id && l.kid_member_id === guestKid?.id && !l.revoked_at)
  );
  const selectedGuest = guestChoices.find((g) => g.id === guestId) ?? null;

  async function handleOpenGuest() {
    if (busy || !guestKid || !selectedGuest) return;
    setBusy(true);
    try {
      const id = await openGuestChat(selectedGuest.id, guestKid.id);
      await refresh();
      onChange();
      setGuestId("");
      showToast(f.guestOpened.replace("{kid}", guestKid.display_name).replace("{guest}", selectedGuest.display_name));
      onOpen(id);
    } catch {
      showToast(strings.common.error);
    } finally {
      setBusy(false);
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !selectedKid || !name.trim()) return;
    setBusy(true);
    try {
      const code = await createFriendCode(selectedKid.id, name, picked);
      setInvite({ code, kid: selectedKid.display_name });
      setName("");
      setPicked([]);
      await refresh();
    } catch {
      showToast(strings.common.error);
    } finally {
      setBusy(false);
    }
  }

  async function handleShare() {
    if (!invite) return;
    const text = friendInvite(f.shareText, {
      kid: invite.kid,
      code: invite.code,
      url: `${window.location.origin}/kid-login`,
    });
    try {
      if (navigator.share) {
        await navigator.share({ text });
      } else {
        await navigator.clipboard.writeText(text);
        showToast(f.copied);
      }
    } catch {
      // the share sheet was closed: nothing to say
    }
  }

  async function handleRevoke(link: FriendLink) {
    const waiting = friendState(link) !== "connected";
    const confirm = link.via_guest ? f.guestCloseAllConfirm : f.revokeConfirm;
    if (!waiting && !(await askConfirm(confirm.replaceAll("{name}", link.friend_name)))) return;
    try {
      await revokeFriend(link.id);
      await refresh();
      onChange();
    } catch {
      showToast(strings.common.error);
    }
  }

  async function handleRemove(link: FriendLink) {
    try {
      await removeFriendCode(link.id);
      setLinks((all) => all.filter((l) => l.id !== link.id));
    } catch {
      showToast(strings.common.error);
    }
  }

  async function handleClose(link: FriendLink, kid: string) {
    const text = link.via_guest
      ? f.guestCloseChatConfirm.replaceAll("{guest}", link.friend_name).replace("{kid}", kid)
      : f.closeChatConfirm.replaceAll("{friend}", link.friend_name).replace("{kid}", kid);
    if (!(await askConfirm(text))) return;
    try {
      await closeFriendChat(link.id);
      await refresh();
      onChange();
    } catch {
      showToast(strings.common.error);
    }
  }

  async function handleAddKid(link: FriendLink, kid: Member) {
    if (busy) return;
    setBusy(true);
    try {
      if (link.via_guest && link.member_id) await openGuestChat(link.member_id, kid.id);
      else await addFriendKid(link.id, kid.id);
      await refresh();
      onChange();
      showToast(f.kidAdded.replace("{kid}", kid.display_name));
    } catch {
      showToast(strings.common.error);
    } finally {
      setBusy(false);
    }
  }

  const kidName = (id: string) => kids.find((k) => k.id === id)?.display_name ?? "";
  const chip = (on: boolean) =>
    `inline-flex min-h-11 items-center rounded-full border px-3 text-sm ${
      on ? "border-sea bg-sea-tint font-semibold text-sea-deep" : "border-line bg-surface text-ink-soft"
    }`;
  const stateText = { waiting: f.waiting, expired: f.expired, connected: f.connected, revoked: f.revoked };

  return (
    <>
      <section className="space-y-3 rounded-card bg-surface p-4 shadow-soft">
        <h2 className="text-lg font-bold text-ink">{f.newTitle}</h2>
        <p className="text-sm text-ink-soft">{f.newHint}</p>
        <form onSubmit={(e) => void handleCreate(e)} className="space-y-3">
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-ink-soft">{f.kidLabel}</legend>
            <div className="flex flex-wrap gap-1.5">
              {kids.map((k) => (
                <button
                  key={k.id}
                  type="button"
                  aria-pressed={selectedKid?.id === k.id}
                  onClick={() => setKidId(k.id)}
                  className={chip(selectedKid?.id === k.id)}
                >
                  {k.display_name}
                </button>
              ))}
            </div>
          </fieldset>
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={60}
            placeholder={f.nameLabel}
            aria-label={f.nameLabel}
            className="w-full rounded-xl border border-line px-3 py-2.5 text-base focus:border-sea focus:outline-none"
          />
          {groups.length > 0 && (
            <fieldset>
              <legend className="mb-1 text-sm font-medium text-ink-soft">{f.groupsLabel}</legend>
              <div className="flex flex-wrap gap-1.5">
                {groups.map((g) => {
                  const on = picked.includes(g);
                  return (
                    <button
                      key={g}
                      type="button"
                      aria-pressed={on}
                      onClick={() => setPicked((p) => (on ? p.filter((x) => x !== g) : [...p, g]))}
                      className={chip(on)}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </fieldset>
          )}
          <button
            type="submit"
            disabled={busy || !selectedKid || !name.trim()}
            className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea disabled:opacity-50"
          >
            {f.create}
          </button>
        </form>
      </section>

      <section className="space-y-3 rounded-card bg-surface p-4 shadow-soft">
        <h2 className="text-lg font-bold text-ink">{f.guestNewTitle}</h2>
        <p className="text-sm text-ink-soft">{f.guestNewHint}</p>
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-ink-soft">{f.guestKidLabel}</legend>
          <div className="flex flex-wrap gap-1.5">
            {kids.map((k) => (
              <button
                key={k.id}
                type="button"
                aria-pressed={guestKid?.id === k.id}
                onClick={() => setGuestKidId(k.id)}
                className={chip(guestKid?.id === k.id)}
              >
                {k.display_name}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="mb-1 text-sm font-medium text-ink-soft">{f.guestLabel}</legend>
          {guestChoices.length === 0 ? (
            <p className="text-sm text-ink-soft">{f.guestNone}</p>
          ) : (
            <div className="flex flex-wrap gap-1.5">
              {guestChoices.map((g) => (
                <button
                  key={g.id}
                  type="button"
                  aria-pressed={selectedGuest?.id === g.id}
                  onClick={() => setGuestId(g.id)}
                  className={chip(selectedGuest?.id === g.id)}
                >
                  {g.display_name}
                </button>
              ))}
            </div>
          )}
        </fieldset>
        <button
          type="button"
          onClick={() => void handleOpenGuest()}
          disabled={busy || !guestKid || !selectedGuest}
          className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea disabled:opacity-50"
        >
          {f.guestOpen}
        </button>
      </section>

      {links.length > 0 && (
        <ul className="space-y-2">
          {groupFriendLinks(links).map(({ key, links: chats }) => {
            const first = chats[0];
            // a code not used yet (or expired, or cancelled): one row, as before
            if (!first.member_id) {
              const state = friendState(first);
              return (
                <li
                  key={key}
                  className="flex items-center justify-between gap-3 rounded-2xl bg-surface px-4 py-2.5 shadow-soft"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-ink">
                      {f.pair.replace("{kid}", kidName(first.kid_member_id)).replace("{friend}", first.friend_name)}
                    </span>
                    <span className="block text-sm text-ink-soft">{stateText[state]}</span>
                  </span>
                  {state === "waiting" && (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(first)}
                      className="min-h-11 shrink-0 font-semibold text-alert"
                    >
                      {f.cancelCode}
                    </button>
                  )}
                  {/* a code nobody used, expired or cancelled: off the list */}
                  {state !== "waiting" && (
                    <button
                      type="button"
                      onClick={() => void handleRemove(first)}
                      className="min-h-11 shrink-0 font-semibold text-ink-soft"
                    >
                      {f.removeCode}
                    </button>
                  )}
                </li>
              );
            }
            // a connected friend, or a guest with chats (00122): every chat of
            // theirs, one per kid
            const isGuest = first.via_guest;
            const open = chats.filter((c) => !c.revoked_at);
            const missing = open.length > 0 ? kids.filter((k) => !open.some((c) => c.kid_member_id === k.id)) : [];
            return (
              <li key={key} className="space-y-2 rounded-2xl bg-surface px-4 py-3 shadow-soft">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0">
                    <span className="block truncate font-bold text-ink">{first.friend_name}</span>
                    <span className="block text-sm text-ink-soft">
                      {isGuest ? (open.length > 0 ? f.guestBadge : f.chatClosed) : open.length > 0 ? f.connected : f.revoked}
                    </span>
                  </span>
                  {open.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleRevoke(open[0])}
                      className="min-h-11 shrink-0 font-semibold text-alert"
                    >
                      {isGuest ? f.guestCloseAll : f.revoke}
                    </button>
                  )}
                </div>
                <ul className="space-y-1 border-t border-hairline pt-2">
                  {chats.map((c) => (
                    <li key={c.id} className="flex min-h-11 items-center justify-between gap-3 text-sm">
                      <button
                        type="button"
                        onClick={() => onOpen(c.id)}
                        className="flex min-h-11 min-w-0 flex-1 items-center gap-1.5 text-start active:opacity-60"
                      >
                        <span className="min-w-0 truncate">
                          <span className="font-semibold text-sea">{f.chatWith.replace("{kid}", kidName(c.kid_member_id))}</span>
                          {c.revoked_at && open.length > 0 && <span className="text-ink-soft"> · {f.chatClosed}</span>}
                        </span>
                        <ChevronForwardIcon className="h-4 w-4 shrink-0 text-ink-soft" />
                      </button>
                      {/* a friend's last open chat is closed by cutting them off;
                          a guest's can always be closed, the guest stays */}
                      {!c.revoked_at && (isGuest || open.length > 1) && (
                        <button
                          type="button"
                          onClick={() => void handleClose(c, kidName(c.kid_member_id))}
                          className="min-h-11 shrink-0 font-semibold text-alert"
                        >
                          {f.closeChat}
                        </button>
                      )}
                    </li>
                  ))}
                </ul>
                {missing.length > 0 && (
                  <div className="space-y-1.5 border-t border-hairline pt-2">
                    <div className="flex flex-wrap gap-1.5">
                      {missing.map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          disabled={busy}
                          onClick={() => void handleAddKid(open[0], k)}
                          className={`${chip(false)} disabled:opacity-50`}
                        >
                          {f.addKid.replace("{kid}", k.display_name)}
                        </button>
                      ))}
                    </div>
                    <p className="text-xs text-ink-soft">{isGuest ? f.guestAddKidHint : f.addKidHint}</p>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {invite && (
        <Sheet open onClose={() => setInvite(null)} title={f.create}>
          <div className="space-y-4 text-center">
            <p className="text-sm text-ink-soft">{f.codeReady}</p>
            <p className="rounded-2xl bg-sea-tint py-6 text-4xl font-bold tracking-[0.2em] text-sea" dir="ltr">
              {invite.code}
            </p>
            <button
              type="button"
              onClick={() => void handleShare()}
              className="w-full rounded-xl bg-sea py-3 font-semibold text-on-sea"
            >
              {f.share}
            </button>
            <button type="button" onClick={() => setInvite(null)} className="w-full py-2 font-semibold text-ink-soft">
              {strings.common.close}
            </button>
          </div>
        </Sheet>
      )}

      <Toast message={toast} />
    </>
  );
}
