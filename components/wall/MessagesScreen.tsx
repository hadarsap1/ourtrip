"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Toast } from "@/components/Toast";
import { getActiveTrip, listMembers } from "@/lib/data/trip";
import { KidTag } from "@/components/KidTag";
import {
  applyWallChange,
  approveMessage,
  canApplyWallChange,
  deleteMessage,
  updateMessage,
  isPending,
  listMessages,
  markReadSoon,
  markWallRead,
  sendMessage,
  setMessageAudience,
  subscribeMessages,
  threadWall,
  type WallMessage,
} from "@/lib/data/messages";
import { listMyGroups } from "@/lib/data/groups";
import { listMessageReactions, pollFeedback } from "@/lib/data/feedback";
import { ReactionRow } from "@/components/feedback/ReactionRow";
import { audienceText } from "@/lib/audience";
import { AudienceSheet } from "@/components/AudienceSheet";
import { askConfirm } from "@/components/ConfirmSheet";
import { formatShortDate } from "@/lib/format";
import { EditIcon, TrashIcon } from "@/components/icons";
import { Composer } from "@/components/ui/Composer";
import { DraftNotice } from "@/components/ui/DraftNotice";
import { PageHeader } from "@/components/ui/PageHeader";
import { EditTextSheet } from "@/components/EditTextSheet";
import { LoadFailed } from "@/components/LoadFailed";
import { strings } from "@/lib/strings";
import { spreadDelay } from "@/lib/realtimeTopic";
import { useMember } from "@/lib/useMember";
import { draftScopes, useTextDraft } from "@/lib/useTextDraft";
import type { Member, Reaction, Trip } from "@/lib/types";

export function MessagesScreen() {
  const { member, memberLoading, memberFailed } = useMember();

  // The composer is sticky at the bottom of <main>, and a sticky element stops
  // at the scroller's padding: main's bottom room (kept for the last card on
  // other screens) left the composer floating 80px above the bottom bar, over
  // the messages. Here the composer is the last thing, so no room is needed.
  useEffect(() => {
    document.body.dataset.chat = "1";
    return () => {
      delete document.body.dataset.chat;
    };
  }, []);
  const [trip, setTrip] = useState<Trip | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [messages, setMessages] = useState<WallMessage[]>([]);
  // emoji on messages (00103): polled like likes elsewhere, not realtime
  const [reactions, setReactions] = useState<Reaction[]>([]);
  const [loading, setLoading] = useState(true);
  // The list did not arrive (no signal): that is not "nothing here yet"
  // (QA 15/11/2026).
  const [loadFailed, setLoadFailed] = useState(false);
  const [sending, setSending] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  // the groups the family can send a new message to (00063/00064)
  const [groups, setGroups] = useState<string[]>([]);
  // who a new message goes to - everyone unless the family picks groups
  const [sendTo, setSendTo] = useState<string[]>([]);
  // answering a message (00066): the reply goes to that message's audience
  const [replyTo, setReplyTo] = useState<WallMessage | null>(null);
  // the audience sheet: for the composer, or for one (pending) message
  const [audienceFor, setAudienceFor] = useState<"compose" | WallMessage | null>(null);
  // editing a message's text after it went out (00076)
  const [editing, setEditing] = useState<WallMessage | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  // What was typed and not sent stays on this device as a draft (the kids,
  // 18/12/2026), with who it was going to: a reply comes back as a reply.
  const {
    text: body,
    setText: setBody,
    restored,
    discard,
  } = useTextDraft({
    memberId: member?.id,
    scope: trip ? draftScopes.wall(trip.id) : null,
    meta: { replyTo: replyTo?.id ?? null, sendTo },
  });
  // the draft's reply and groups are put back once, when the wall is in
  const [draftApplied, setDraftApplied] = useState<string | null>(null);
  if (restored && !loading && draftApplied !== restored.savedAt) {
    setDraftApplied(restored.savedAt);
    const replyId = typeof restored.meta.replyTo === "string" ? restored.meta.replyTo : null;
    const reply = replyId ? (messages.find((m) => m.id === replyId) ?? null) : null;
    if (reply) setReplyTo(reply);
    // only groups that still exist and that this member may send to
    const to = Array.isArray(restored.meta.sendTo)
      ? restored.meta.sendTo.filter((g): g is string => typeof g === "string" && groups.includes(g))
      : [];
    if (!reply && to.length > 0) setSendTo(to);
  }
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const showToast = useCallback((message: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);

  const refresh = useCallback(
    async (tripId: string, memberId: string | null) => {
      const next = await listMessages(tripId);
      setMessages(next);
      // reading a feed marks its messages read → unread badges clear
      if (memberId) {
        void markWallRead(tripId, memberId, next.map((m) => m.id)).catch(() => {});
      }
    },
    []
  );

  const reloadReactions = useCallback(() => {
    if (!trip) return;
    void listMessageReactions(trip.id)
      .then(setReactions)
      // a missed refresh keeps the last likes; the next one tries again
      .catch(() => {});
  }, [trip]);

  useEffect(() => {
    if (!trip) return;
    reloadReactions();
    return pollFeedback(reloadReactions);
  }, [trip, reloadReactions]);

  const retryLoad = useCallback(async () => {
    if (!trip) return;
    try {
      await refresh(trip.id, member?.id ?? null);
      setLoadFailed(false);
    } catch {
      // still no line: the notice stays, and tries again by itself
    }
  }, [trip, member, refresh]);

  useEffect(() => {
    // Nothing to fetch until a member is resolved. When resolution finishes
    // and produces nobody, `loading` is left as-is on purpose - the render
    // below only treats it as meaningful once a member exists.
    if (memberLoading || !member) return;
    let cancelled = false;
    let unsubscribe = () => {};
    let debounce: ReturnType<typeof setTimeout> | null = null;

    void (async () => {
      const activeTrip = await getActiveTrip();
      if (cancelled || !activeTrip) {
        setLoading(false);
        return;
      }
      setTrip(activeTrip);
      try {
        await refresh(activeTrip.id, member.id);
        const [tripMembers, myGroups] = await Promise.all([
          listMembers(activeTrip.id),
          // no groups (or a failed lookup) = the wall as it always was
          listMyGroups(member.role).catch(() => []),
        ]);
        if (!cancelled) {
          setMembers(tripMembers);
          setGroups(myGroups);
        }
      } catch {
        if (!cancelled) {
          showToast(strings.common.error);
          setLoadFailed(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }

      // The screen may have closed during the awaits above: subscribing now
      // would leave a channel no cleanup ever removes.
      if (cancelled) return;
      // A change is applied from its payload; only one that cannot be (no
      // row in it) costs a refetch, spread out so a crowd of readers does not
      // ask at the same instant.
      unsubscribe = subscribeMessages(activeTrip.id, (change) => {
        if (canApplyWallChange(change)) {
          setMessages((list) => applyWallChange(list, change));
          const row = change.new;
          if (change.eventType !== "DELETE" && row.id && row.sender_id !== member.id) {
            markReadSoon(member.id, row.id);
          }
          return;
        }
        if (debounce) clearTimeout(debounce);
        debounce = setTimeout(() => {
          void refresh(activeTrip.id, member.id).catch(() => {});
        }, spreadDelay(200));
      });
    })();

    return () => {
      cancelled = true;
      if (debounce) clearTimeout(debounce);
      unsubscribe();
    };
  }, [member, memberLoading, refresh, showToast]);

  const threads = useMemo(() => threadWall(messages), [messages]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length]);

  async function handleSend(e: React.FormEvent) {
    e.preventDefault();
    if (!trip || !member || !body.trim() || sending) return;
    setSending(true);
    const text = body;
    setBody("");
    try {
      await sendMessage(trip.id, member.id, text, sendTo, replyTo?.id ?? null);
      // groups and a reply are for one message, never the next one by accident
      setSendTo([]);
      setReplyTo(null);
      await refresh(trip.id, member.id);
      if (member.role === "kid") showToast(strings.wall.sentForApproval);
    } catch {
      setBody(text);
      showToast(strings.common.error);
    } finally {
      setSending(false);
    }
  }

  // `loading` only means "this member's data is on its way", so it is only
  // consulted once there IS a member. Previously the guard was
  // `loading || !member`, which meant a failed member lookup (an expired
  // session returns 401) left the screen on "loading…" forever, with nothing
  // said and nothing to act on - reported from production 2026-08-29.
  if (memberLoading || (member && loading)) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8">
        <p className="text-center text-ink-soft">{strings.common.loading}</p>
      </div>
    );
  }

  // A lookup that failed is not an expired session: offer a retry, not a
  // sign-out (see lib/useMember.ts).
  if (memberFailed) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8 text-center">
        <h1 className="ot-title mb-3">{strings.wall.title}</h1>
        <p className="mb-3 text-ink-soft">{strings.common.memberFailed}</p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="inline-flex min-h-[44px] items-center font-semibold text-sea underline"
        >
          {strings.common.retry}
        </button>
      </div>
    );
  }

  if (!member) {
    return (
      <div className="mx-auto max-w-lg px-4 pt-8 text-center">
        <h1 className="ot-title mb-3">{strings.wall.title}</h1>
        <p className="mb-3 text-ink-soft">{strings.common.noMember}</p>
        <Link href="/login" className="inline-flex min-h-[44px] items-center font-semibold text-sea underline">
          {strings.common.signInAgain}
        </Link>
      </div>
    );
  }

  const senderName = (id: string) =>
    id === member.id
      ? strings.wall.me
      : (members.find((m) => m.id === id)?.display_name ?? "");
  const isOwner = member.role === "owner";
  const hint =
    member.role === "owner"
      ? strings.wall.ownerHint
      : member.role === "kid"
        ? strings.wall.kidHint
        : strings.wall.guestHint;

  // Approving, rejecting and taking back are each one write RLS already
  // allows this role (00049); the list refreshes from the server after.
  const act = (fn: () => Promise<void>) => {
    if (!trip) return;
    void fn()
      .then(() => refresh(trip.id, member.id))
      .catch(() => showToast(strings.common.error));
  };

  /** One message on the wall. A reply sits under its message and has no
   *  audience of its own to show or change (00066). */
  const bubble = (message: WallMessage, isReply: boolean) => {
    const mine = message.sender_id === member.id;
    const pending = isPending(message);
    const soft = "text-muted";
    // one card per message (קרם חם): mine on green-soft, the rest on surface
    return (
      <div
        key={message.id}
        className={`flex flex-col gap-1.5 rounded-3xl px-4 py-3.5 text-ink ${
          mine ? "bg-green-soft" : "bg-surface shadow-soft"
        } ${pending ? "border-2 border-dashed border-sun-deep" : ""}`}
      >
        {/* name on the start side, date on the end side, with a real gap
            between them (it read "Asaf Lotan31/10") */}
        <div className="flex items-center gap-3 text-sm">
          <p className="min-w-0 flex-1 truncate font-bold text-green">
            <bdi>{senderName(message.sender_id)}</bdi>
            {!mine && <KidTag names={members.find((m) => m.id === message.sender_id)?.kid_names} />}
          </p>
          <span className="shrink-0 font-medium text-muted" dir="ltr">
            {formatShortDate(message.created_at.slice(0, 10))}
          </span>
          {/* the writer edits their own original, a parent any message; a
              parent's bridge copy is the parent's, not the writer's (00076) */}
          {(isOwner || (mine && !message.origin_message_id && !message.origin_comment_id)) && (
            <button
              type="button"
              aria-label={strings.common.edit}
              onClick={() => setEditing(message)}
              className="-my-2 grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted active:bg-paper-deep"
            >
              <EditIcon className="h-4 w-4" />
            </button>
          )}
          {/* a parent deletes any message once it is out (messages_owner_all);
              a pending one keeps its own "לא לשלוח" below */}
          {isOwner && !pending && (
            <button
              type="button"
              aria-label={strings.wall.remove}
              onClick={async () => {
                if (!(await askConfirm(strings.wall.removeConfirm))) return;
                act(() => deleteMessage(message.id).then(() => showToast(strings.wall.removed)));
              }}
              className="-my-2 -me-1.5 grid h-8 w-8 shrink-0 place-items-center rounded-full text-muted active:bg-paper-deep"
            >
              <TrashIcon className="h-4 w-4" />
            </button>
          )}
        </div>
        <p className="whitespace-pre-wrap break-words text-lg leading-[1.35]">{message.body}</p>
        {/* who a message went to, when not everyone - a reply goes with its
            message. Parents also see a waiting one's and change it: the kid's
            choice is a suggestion. */}
        {!isReply && (message.audience.length > 0 || (isOwner && pending)) && (
          <p className={`mt-1 text-xs ${soft}`}>
            {message.audience.length > 0
              ? strings.audience.onlyTo.replace("{to}", audienceText(message.audience)!)
              : strings.wall.toEveryone}
            {isOwner && pending && (
              <button
                type="button"
                onClick={() => setAudienceFor(message)}
                className="ms-1.5 font-semibold underline"
              >
                {strings.wall.changeAudience}
              </button>
            )}
          </p>
        )}
        {/* emoji and "answer" once a message is out - a waiting one can
            get neither (00066, 00103) */}
        {!pending && trip && (
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <ReactionRow
              tripId={trip.id}
              memberId={member.id}
              target={{ messageId: message.id }}
              reactions={reactions}
              onChanged={reloadReactions}
              onToast={showToast}
              tone="plain"
            />
            <button
              type="button"
              onClick={() => {
                // a reply to a reply answers the message itself (00066)
                setReplyTo(isReply ? (messages.find((m) => m.id === message.reply_to) ?? null) : message);
                inputRef.current?.focus();
              }}
              className="ms-auto flex min-h-10 items-center px-1 text-[0.9375rem] font-bold text-green underline underline-offset-2"
            >
              {strings.wall.reply}
            </button>
          </div>
        )}
        {pending && (
          <div className={`mt-1.5 flex flex-wrap items-center gap-2 text-xs font-semibold ${soft}`}>
            <span>{strings.wall.pending}</span>
            {isOwner && (
              <>
                <button
                  type="button"
                  onClick={() => act(() => approveMessage(message.id))}
                  className="min-h-10 rounded-full bg-green px-4 font-bold text-on-green"
                >
                  {strings.wall.approve}
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!(await askConfirm(strings.wall.rejectConfirm))) return;
                    act(() => deleteMessage(message.id));
                  }}
                  className="ot-press min-h-9 rounded-full bg-surface px-3 font-semibold text-ink-soft shadow-soft"
                >
                  {strings.wall.reject}
                </button>
              </>
            )}
            {mine && !isOwner && (
              <button
                type="button"
                onClick={async () => {
                  if (!(await askConfirm(strings.wall.takeBackConfirm))) return;
                  act(() => deleteMessage(message.id));
                }}
                className="min-h-9 font-bold underline"
              >
                {strings.wall.takeBack}
              </button>
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col px-[18px] pt-[26px]">
      <PageHeader title={strings.wall.title} subtitle={hint} className="mb-3" />

      <div className="flex-1 space-y-3 pb-3">
        {threads.length === 0 && loadFailed ? (
          <LoadFailed onRetry={retryLoad} />
        ) : threads.length === 0 ? (
          <p className="rounded-card bg-surface p-8 text-center text-sm text-ink-soft shadow-card">
            {strings.wall.empty}
          </p>
        ) : (
          threads.map(({ message, replies }) => (
            <div key={message.id} className="space-y-1.5">
              {bubble(message, false)}
              {replies.length > 0 && (
                <div className="space-y-2 border-s-2 border-line ps-3 ms-3">
                  {replies.map((reply) => bubble(reply, true))}
                </div>
              )}
            </div>
          ))
        )}
        <div ref={bottomRef} />
      </div>

      {/* the reply / audience line rides with the composer, so it is in
          view whenever the composer is - also after "תשובה" on an old message */}
      <div className="ot-dock sticky bottom-0 -mx-[18px] space-y-1.5 bg-bg px-3 pt-2 pb-3">
        {/* Answering: the reply goes where the message went - nothing to
            choose (00066). A new message: everyone, unless the family picks
            groups; a guest's new message always goes to everyone. */}
        {replyTo ? (
          <div className="flex items-start gap-2 rounded-xl bg-surface px-3 py-2 text-xs text-ink-soft">
            <p className="min-w-0 flex-1">
              <span className="font-semibold text-ink">
                {replyTo.sender_id === member.id
                  ? strings.wall.replyingToMine
                  : strings.wall.replyingTo.replace("{name}", senderName(replyTo.sender_id))}
              </span>{" "}
              <span className="line-clamp-1">{replyTo.body}</span>
              <span className="block">
                {replyTo.audience.length > 0
                  ? strings.wall.replyGoesTo.replace("{to}", audienceText(replyTo.audience)!)
                  : strings.wall.replyGoesToEveryone}
              </span>
            </p>
            <button
              type="button"
              onClick={() => setReplyTo(null)}
              className="min-h-8 shrink-0 font-semibold text-sea underline"
            >
              {strings.wall.cancelReply}
            </button>
          </div>
        ) : (
          member.role !== "guest" &&
          groups.length > 0 && (
            <p className="flex items-center gap-1.5 text-xs text-ink-soft">
              {sendTo.length === 0
                ? strings.wall.sendingToEveryone
                : strings.wall.sendingTo.replace("{to}", audienceText(sendTo)!)}
              <button
                type="button"
                onClick={() => setAudienceFor("compose")}
                className="min-h-8 font-semibold text-sea underline"
              >
                {strings.wall.changeAudience}
              </button>
            </p>
          )
        )}
        {restored && body.trim() !== "" && <DraftNotice onDiscard={discard} />}
        <Composer
          value={body}
          onChange={setBody}
          onSubmit={(e) => void handleSend(e)}
          placeholder={strings.wall.placeholder}
          label={strings.wall.placeholder}
          disabled={sending}
          inputRef={inputRef}
        />
      </div>

      {audienceFor && (
        <AudienceSheet
          groups={groups}
          value={audienceFor === "compose" ? sendTo : audienceFor.audience}
          onClose={() => setAudienceFor(null)}
          onSave={async (audience) => {
            if (audienceFor === "compose") {
              setSendTo(audience);
              setAudienceFor(null);
              return;
            }
            const id = audienceFor.id;
            setAudienceFor(null);
            act(() => setMessageAudience(id, audience).then(() => showToast(strings.audience.saved)));
          }}
        />
      )}

      {editing && (
        <EditTextSheet
          initial={editing.body}
          draft={{ memberId: member.id, scope: draftScopes.editWall(editing.id) }}
          onClose={() => setEditing(null)}
          onSave={async (text) => {
            const wasOut = !isPending(editing);
            await updateMessage(editing.id, text);
            setEditing(null);
            showToast(
              member.role === "kid" && wasOut ? strings.editText.backToApproval : strings.editText.saved
            );
            if (trip) await refresh(trip.id, member.id);
          }}
        />
      )}
      <Toast message={toast} />
    </div>
  );
}
