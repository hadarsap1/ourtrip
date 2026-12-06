"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { resetAuthGate } from "@/components/AuthGate";
import { checkFriendCode, isKidDevice, registerDevice, registerFriendDevice, unlockWithPin, type RegisterResult } from "@/lib/data/kids";
import { isFriendCode, isPin } from "@/lib/friendCode";
import { CheckIcon, CloseIcon } from "@/components/icons";
import { strings } from "@/lib/strings";
import { useIsKidDevice, useKidDisplayName } from "@/lib/useKidDevice";
import { refreshMember } from "@/lib/useMember";

export function KidLoginScreen() {
  const router = useRouter();
  // Read after mount, not during render: localStorage doesn't exist on the
  // server, so deciding the phase in the render body mismatched hydration.
  const registered = useIsKidDevice();
  const kidName = useKidDisplayName();
  const [override, setOverride] = useState<"register" | "friendPin" | "pin" | null>(null);
  const phase = override ?? (registered ? "pin" : "register");
  const setPhase = setOverride;
  const [code, setCode] = useState("");
  const [pin, setPin] = useState("");
  // the friend's PIN is typed twice: a typo would lock the tablet for good,
  // since the code is spent and a friend has no PIN reset
  const [pinAgain, setPinAgain] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleRegister(e: React.FormEvent) {
    e.preventDefault();
    if (busy || code.trim().length < 6) return;
    setMessage(null);
    setBusy(true);
    // a friend's family chooses the secret code before the tablet is bound -
    // once the server says the code is live, so a dead one is told now
    if (isFriendCode(code)) {
      const result = await checkFriendCode(code.trim()).catch(
        () => ({ status: "network" }) as const
      );
      if (result.status === "ok") {
        setPin("");
        setPinAgain("");
        setPhase("friendPin");
        setBusy(false);
      } else {
        showRegisterResult(result);
      }
      return;
    }
    const result = await registerDevice(code.trim()).catch(
      () => ({ status: "network" }) as const
    );
    showRegisterResult(result);
  }

  async function handleFriendPin(e: React.FormEvent) {
    e.preventDefault();
    if (busy || !isPin(pin)) return;
    if (pin !== pinAgain) {
      setPinAgain("");
      setMessage(strings.kidLogin.friendPinMismatch);
      return;
    }
    setBusy(true);
    setMessage(null);
    const result = await registerFriendDevice(code.trim(), pin).catch(
      () => ({ status: "network" }) as const
    );
    if (result.status === "invalid") setPhase("register");
    showRegisterResult(result);
  }

  function showRegisterResult(result: RegisterResult) {
    if (result.status === "ok") {
      setPhase("pin");
      setPin("");
    } else if (result.status === "invalid") {
      setMessage(strings.kidLogin.invalidCode);
    } else if (result.status === "busy") {
      setMessage(strings.kidLogin.tooManyAttempts);
    } else if (result.status === "network") {
      setMessage(strings.kidLogin.registerNetwork);
    } else {
      // Not the child's problem and not the code's: show the step that
      // failed, because that is what tells a parent which switch to flip.
      // Hiding it behind "the code is wrong" is what made this unfixable from
      // the tablet. Since 19/11 it is a fixed step code (e.g.
      // create_user_failed); the raw message is in the function log.
      setMessage(`${strings.kidLogin.registerFailed} (${result.detail})`);
    }
    setBusy(false);
  }

  async function submitPin(fullPin: string) {
    if (busy) return;
    setBusy(true);
    setMessage(null);
    const result = await unlockWithPin(fullPin).catch(
      () => ({ status: "error" }) as const
    );
    setPin("");
    if (result.status === "ok") {
      resetAuthGate();
      refreshMember();
      router.replace("/");
      return;
    }
    if (result.status === "wrong") {
      setMessage(
        `${strings.kidLogin.wrongPin} (${strings.kidLogin.attemptsLeft}: ${result.attemptsLeft})`
      );
    } else if (result.status === "locked") {
      setMessage(strings.kidLogin.locked);
    } else if (result.status === "disabled") {
      // Nothing the kid can do, and nothing retrying will fix.
      setMessage(strings.kidLogin.unlockDisabled);
    } else if (result.status === "offline") {
      setMessage(strings.kidLogin.unlockOffline);
    } else if (!isKidDevice()) {
      // device was revoked - back to registration
      setPhase("register");
      setMessage(strings.kidLogin.invalidCode);
    } else {
      setMessage(strings.kidLogin.unlockError);
    }
    setBusy(false);
  }

  function pressDigit(digit: string) {
    if (busy) return;
    const next = (pin + digit).slice(0, 6);
    setPin(next);
    if (next.length === 6) void submitPin(next);
  }

  return (
    <div className="mx-auto flex min-h-[80dvh] max-w-sm flex-col justify-center px-6 py-8">
      <h1 className="mb-2 text-center text-3xl font-bold text-sea">
        {strings.kidLogin.title}
      </h1>

      {phase === "friendPin" ? (
        <>
          <h2 className="mt-4 text-center text-lg font-semibold">{strings.kidLogin.friendPinTitle}</h2>
          <p className="mb-6 text-center text-sm text-ink-soft">{strings.kidLogin.friendPinHint}</p>
          <form onSubmit={(e) => void handleFriendPin(e)} className="space-y-4">
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, ""))}
              maxLength={6}
              autoFocus
              aria-label={strings.kidLogin.friendPinLabel}
              placeholder={strings.kidLogin.friendPinLabel}
              className="w-full rounded-2xl border-2 border-line px-4 py-4 text-center text-2xl font-bold tracking-[0.4em] placeholder:text-base placeholder:font-normal placeholder:tracking-normal focus:border-sea focus:outline-none"
              dir="ltr"
            />
            <input
              type="password"
              inputMode="numeric"
              autoComplete="new-password"
              value={pinAgain}
              onChange={(e) => setPinAgain(e.target.value.replace(/\D/g, ""))}
              maxLength={6}
              aria-label={strings.kidLogin.friendPinConfirmLabel}
              placeholder={strings.kidLogin.friendPinConfirmLabel}
              className="w-full rounded-2xl border-2 border-line px-4 py-4 text-center text-2xl font-bold tracking-[0.4em] placeholder:text-base placeholder:font-normal placeholder:tracking-normal focus:border-sea focus:outline-none"
              dir="ltr"
            />
            <button
              type="submit"
              disabled={busy || !isPin(pin) || pinAgain.length < 4}
              className="w-full rounded-2xl bg-sea py-4 text-lg font-bold text-on-sea hover:bg-sea-deep disabled:opacity-50"
            >
              {strings.kidLogin.connect}
            </button>
          </form>
          <button
            type="button"
            onClick={() => {
              setPin("");
              setPinAgain("");
              setMessage(null);
              setPhase("register");
            }}
            disabled={busy}
            className="mt-4 inline-flex min-h-[44px] items-center justify-center self-center text-sm text-ink-soft underline"
          >
            {strings.kidLogin.friendBackToCode}
          </button>
        </>
      ) : phase === "register" ? (
        <>
          <h2 className="mt-4 text-center text-lg font-semibold">
            {strings.kidLogin.codeTitle}
          </h2>
          <p className="mb-6 text-center text-sm text-ink-soft">
            {strings.kidLogin.codeHint}
          </p>
          <form onSubmit={(e) => void handleRegister(e)} className="space-y-4">
            <input
              type="text"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder={strings.kidLogin.codePlaceholder}
              maxLength={8}
              autoFocus
              className="w-full rounded-2xl border-2 border-line px-4 py-4 text-center text-2xl font-bold tracking-[0.4em] focus:border-sea focus:outline-none"
              dir="ltr"
            />
            <button
              type="submit"
              disabled={busy || code.trim().length < 6}
              className="w-full rounded-2xl bg-sea py-4 text-lg font-bold text-on-sea hover:bg-sea-deep disabled:opacity-50"
            >
              {strings.kidLogin.connect}
            </button>
          </form>
        </>
      ) : (
        <>
          <h2 className="mt-2 text-center text-xl font-semibold">
            {strings.kidLogin.pinTitle}
            {kidName ? ` ${kidName}!` : "!"}
          </h2>
          <p className="mb-4 text-center text-sm text-ink-soft">
            {strings.kidLogin.pinHint}
          </p>

          {/* PIN dots */}
          <div className="mb-6 flex justify-center gap-3" dir="ltr">
            {[0, 1, 2, 3, 4, 5].map((i) => (
              <span
                key={i}
                className={`h-4 w-4 rounded-full ${
                  i < pin.length ? "bg-sea" : "bg-line"
                } ${i >= 4 && pin.length < 5 ? "opacity-40" : ""}`}
              />
            ))}
          </div>

          {/* number pad */}
          <div className="mx-auto grid w-64 grid-cols-3 gap-3" dir="ltr">
            {["1", "2", "3", "4", "5", "6", "7", "8", "9"].map((d) => (
              <button
                key={d}
                type="button"
                onClick={() => pressDigit(d)}
                disabled={busy}
                className="rounded-2xl bg-surface py-4 text-2xl font-bold text-ink shadow-sm active:bg-sea-tint disabled:opacity-50"
              >
                {d}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setPin("")}
              disabled={busy}
              aria-label={strings.kidLogin.delete}
              className="rounded-2xl bg-paper-deep py-4 text-lg font-bold text-ink-soft"
            >
              <CloseIcon className="mx-auto h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={() => pressDigit("0")}
              disabled={busy}
              className="rounded-2xl bg-surface py-4 text-2xl font-bold text-ink shadow-sm active:bg-sea-tint disabled:opacity-50"
            >
              0
            </button>
            <button
              type="button"
              onClick={() => pin.length >= 4 && void submitPin(pin)}
              disabled={busy || pin.length < 4}
              className="rounded-2xl bg-sea py-4 text-lg font-bold text-on-sea disabled:opacity-40"
            >
              <CheckIcon className="mx-auto h-5 w-5" />
            </button>
          </div>
        </>
      )}

      {message && (
        <p className="mt-6 rounded-xl bg-alert-tint px-3 py-2.5 text-center text-sm font-medium text-alert">
          {message}
        </p>
      )}

      <Link
        href="/login"
        className="mt-8 inline-flex min-h-[44px] items-center justify-center self-center text-sm text-ink-soft underline"
      >
        {strings.kidLogin.backToParents}
      </Link>
    </div>
  );
}
