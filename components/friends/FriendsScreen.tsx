"use client";

import { useCallback, useEffect, useState } from "react";
import { LoadFailed } from "@/components/LoadFailed";
import { ChatPushInvite } from "@/components/friends/ChatPushInvite";
import { FriendAlertCard } from "@/components/friends/FriendAlertCard";
import { FriendChat } from "@/components/friends/FriendChat";
import { FriendsAdmin } from "@/components/friends/FriendsAdmin";
import { DraftChip } from "@/components/ui/DraftNotice";
import { PageHeader } from "@/components/ui/PageHeader";
import { listFriendChannels, type FriendChannel } from "@/lib/data/friends";
import { strings } from "@/lib/strings";
import { useMember } from "@/lib/useMember";
import { draftScopes, useDraftScopes } from "@/lib/useTextDraft";

/** The friends screen for the three who have one: a kid (their friends), a
 *  friend or a guest with a chat (00122) (their chats, one per kid; a single
 *  one opens at once) and a parent (invite, read, cut off). */
export function FriendsScreen() {
  const f = strings.friends;
  const { member, memberLoading } = useMember();
  const [channels, setChannels] = useState<FriendChannel[] | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  // chats with text started and not sent on this device get a "טיוטה" mark
  const drafts = useDraftScopes(
    member?.role === "owner" ? null : member?.id,
    (channels ?? []).map((c) => draftScopes.friendChat(c.link_id))
  );

  const load = useCallback(async () => {
    try {
      setChannels(await listFriendChannels());
      setLoadFailed(false);
    } catch {
      setLoadFailed(true);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- state is set after the fetch
    if (member) void load();
  }, [member, load]);

  // a tap on a new-message notification opens that chat (00112)
  useEffect(() => {
    const chat = new URLSearchParams(window.location.search).get("chat");
    if (!chat) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read once from the address
    setOpenId(chat);
    window.history.replaceState(null, "", window.location.pathname);
  }, []);

  if (memberLoading || !member) {
    return <p className="pt-8 text-center text-ink-soft">{strings.common.loading}</p>;
  }

  const isParent = member.role === "owner";
  // a friend with one chat goes straight in; with a chat per kid (00111) they
  // pick the kid from the list
  const only = member.role === "guest" && channels?.length === 1 ? channels[0] : null;
  const open = only ?? channels?.find((c) => c.link_id === openId) ?? null;

  if (open) {
    return (
      <FriendChat
        key={open.link_id}
        channel={open}
        member={member}
        onBack={
          only
            ? null
            : () => {
                setOpenId(null);
                void load();
              }
        }
      />
    );
  }

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-4 px-4 pt-5 pb-8 sm:max-w-2xl">
      <PageHeader title={isParent ? f.ownerTitle : member.role === "guest" ? f.guestTitle : f.title} />

      {!isParent && <ChatPushInvite />}

      {loadFailed ? (
        <LoadFailed onRetry={load} />
      ) : channels === null ? (
        <p className="text-center text-ink-soft">{strings.common.loading}</p>
      ) : channels.length === 0 ? (
        <p className="rounded-card bg-surface p-6 text-center text-sm text-ink-soft shadow-card">
          {f.empty}
        </p>
      ) : (
        <ul className="space-y-2.5">
          {channels.map((c) => (
            <li key={c.link_id}>
              <button
                type="button"
                onClick={() => setOpenId(c.link_id)}
                className="flex min-h-16 w-full items-center justify-between gap-3 rounded-card bg-surface px-4 py-3 text-start shadow-soft active:bg-paper-deep"
              >
                <span className="min-w-0">
                  <span className="block truncate text-lg font-bold text-ink">
                    {isParent
                      ? f.pair.replace("{kid}", c.kid_name).replace("{friend}", c.friend_name)
                      : member.id === c.friend_member_id
                        ? c.kid_name
                        : c.friend_name}
                  </span>
                  {c.revoked && <span className="block text-sm text-ink-soft">{f.revoked}</span>}
                  {drafts.has(draftScopes.friendChat(c.link_id)) && <DraftChip className="mt-1" />}
                </span>
                {c.unread > 0 && (
                  <span
                    aria-label={f.unread.replace("{n}", String(c.unread))}
                    className="flex h-7 min-w-7 shrink-0 items-center justify-center rounded-full bg-coral px-1.5 text-sm font-extrabold text-on-coral"
                  >
                    {c.unread > 9 ? "9+" : c.unread}
                  </span>
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {isParent && <FriendAlertCard tripId={member.trip_id} />}
      {isParent && <FriendsAdmin tripId={member.trip_id} onChange={() => void load()} onOpen={(id) => {
        setOpenId(id);
        window.scrollTo(0, 0);
      }} />}
    </div>
  );
}
