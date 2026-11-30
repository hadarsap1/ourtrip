"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState } from "react";
import { getSupabase } from "@/lib/supabase";
import { requestGuestLoginLink } from "@/lib/data/guests";
import { strings } from "@/lib/strings";
import { JoinOffer } from "@/components/auth/JoinOffer";

export function LoginScreen() {
  // The welcome email's button lands here as /login?email=...: the address
  // comes filled in, so the guest only presses Google or "send me a link".
  const emailFromLink = useSearchParams().get("email")?.trim().slice(0, 254) ?? "";
  const [error, setError] = useState<string | null>(null);
  const [email, setEmail] = useState(emailFromLink);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const supabase = getSupabase();
  const router = useRouter();

  // A guest who is already signed in and taps that button again goes
  // straight to the app (only on that link, so no other path changes).
  useEffect(() => {
    if (!emailFromLink || !supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/");
    });
  }, [emailFromLink, supabase, router]);

  async function signIn() {
    if (!supabase) {
      setError(strings.auth.missingEnv);
      return;
    }
    const { error: err } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
    if (err) setError(err.message);
  }

  // guests who joined with an email have no Google way in (00075)
  async function sendLink() {
    if (sending || !email.trim()) return;
    setSending(true);
    setError(null);
    try {
      await requestGuestLoginLink(email.trim());
      setSent(true);
    } catch {
      setError(strings.auth.emailError);
    } finally {
      setSending(false);
    }
  }

  return (
    <div className="mx-auto flex min-h-full max-w-lg flex-col justify-center px-5 pb-16">
      <div className="ot-postcard mb-8 p-7 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element -- static brand badge */}
        <img
          src="/sovev/badge-192.webp"
          alt=""
          className="relative z-10 mx-auto h-24 w-24 rounded-full border-[3px] border-white/90 object-cover"
        />
        <h1 className="relative z-10 mt-3 text-4xl">{strings.appName}</h1>
        <p className="relative z-10 mt-1 text-white/80">{strings.appDescription}</p>
      </div>
      <button
        type="button"
        onClick={signIn}
        className="rounded-full bg-sea px-8 py-3.5 text-center font-semibold text-on-sea shadow-sm active:bg-sea-deep"
      >
        {strings.auth.signIn}
      </button>
      <p className="my-5 flex items-center gap-3 text-sm text-ink-soft before:h-px before:flex-1 before:bg-line after:h-px after:flex-1 after:bg-line">
        {strings.auth.or}
      </p>
      {sent ? (
        <p className="rounded-2xl border border-line bg-surface p-4 text-center text-sm text-ink" role="status">
          {strings.auth.emailSent}
        </p>
      ) : (
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            void sendLink();
          }}
        >
          <label htmlFor="login-email" className="block text-center text-sm font-medium text-ink-soft">
            {strings.auth.emailTitle}
          </label>
          <input
            id="login-email"
            type="email"
            required
            maxLength={254}
            autoComplete="email"
            inputMode="email"
            dir="ltr"
            placeholder={strings.auth.emailLabel}
            aria-label={strings.auth.emailLabel}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="w-full rounded-xl border border-line bg-surface px-3 py-2.5 text-base focus:border-sea focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending}
            className="w-full rounded-full px-8 py-3 text-center font-semibold text-ink-soft disabled:opacity-60 bg-surface shadow-soft ot-press"
          >
            {sending ? strings.auth.emailSending : strings.auth.emailSend}
          </button>
        </form>
      )}
      {error && (
        <p className="mt-5 text-center text-sm text-alert">{error}</p>
      )}
      <JoinOffer className="mt-6" />
      <Link
        href="/kid-login"
        className="mt-8 inline-flex min-h-[44px] items-center justify-center self-center text-sm text-ink-soft underline"
      >
        {strings.kidLogin.title}
      </Link>
    </div>
  );
}
