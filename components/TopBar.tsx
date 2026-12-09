"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { ChevronBackIcon } from "@/components/icons";
import { nextStack, parentOf, showsBack } from "@/lib/backNav";
import { isEnabled } from "@/lib/flags";
import { useMember } from "@/lib/useMember";
import { strings } from "@/lib/strings";

// The thin (44px) strip above the screen, so it covers none of the screens'
// own header buttons.
//
//  * Back, on every screen but home and the sign-in screens (Hadar
//    06/12/2026): to the screen the user came from, or up to the screen's
//    parent when the app opened straight on it. Every role, every size.
//  * SOS one tap away on every phone screen (Hadar 25/11/2026, amends #56).
//    Not on Today and the kid home ("/"), whose place band carries SOS
//    already, nor on the emergency page itself. Parents and kids only -
//    guests have no emergency page (RoleGate). Phones only: the desktop rail
//    lists it. The page opens offline (rule 6), so the link is always worth
//    showing.

const SOS_HIDDEN_ON = ["/emergency", "/login", "/auth/", "/kid-login", "/offline", "/s/", "/join/", "/email-off/", "/legal/"];
const STACK_KEY = "ot-nav-stack";
const noop = () => () => {};

function readStack(): string[] {
  try {
    const v = JSON.parse(sessionStorage.getItem(STACK_KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((p): p is string => typeof p === "string") : [];
  } catch {
    return [];
  }
}

function writeStack(stack: string[]) {
  try {
    sessionStorage.setItem(STACK_KEY, JSON.stringify(stack));
  } catch {
    // private mode: back still works through the parent fallback
  }
}

export function TopBar() {
  const sosOn = useSyncExternalStore(noop, () => isEnabled("sosStrip"), () => false);
  const pathname = usePathname() ?? "/";
  const router = useRouter();
  const { member } = useMember();
  const role = member?.role;

  // every visit, whatever opened it (a link, a tab, the browser's own back)
  useEffect(() => {
    writeStack(nextStack(readStack(), pathname));
  }, [pathname]);

  const back = showsBack(pathname);
  const sos =
    sosOn && (role === "owner" || role === "kid") && pathname !== "/" && !SOS_HIDDEN_ON.some((p) => pathname.startsWith(p));
  if (!back && !sos) return null;

  const goBack = () => {
    const stack = readStack();
    if (stack.length > 1 && stack[stack.length - 1] === pathname) {
      router.back();
    } else {
      // nothing before this screen in the app: up to its parent, in place
      router.replace(parentOf(pathname, role));
    }
  };

  return (
    <div
      className={`flex h-11 shrink-0 items-center justify-between border-b border-hairline bg-paper px-1.5 lg:ps-[228px] ${
        sos ? "" : "lg:border-b-0"
      }`}
    >
      {back ? (
        <button
          type="button"
          onClick={goBack}
          aria-label={strings.common.backLabel}
          className="flex min-h-11 items-center gap-0.5 rounded-full pe-3 ps-1.5 text-[1.0625rem] font-medium text-sea active:bg-paper-deep"
        >
          <ChevronBackIcon className="h-5 w-5" />
          {strings.common.back}
        </button>
      ) : (
        <span />
      )}
      {sos && (
        <Link
          href="/emergency"
          aria-label={strings.emergency.sosStripLabel}
          className="me-1.5 flex min-h-[36px] min-w-[56px] items-center justify-center rounded-full bg-alert px-3 text-xs font-extrabold tracking-[0.06em] text-on-alert active:opacity-90 lg:hidden"
        >
          {strings.emergency.sos}
        </Link>
      )}
    </div>
  );
}
