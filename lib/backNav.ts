// The global back button (Hadar 06/12/2026: every screen needs a way back to
// the previous one). A short stack of the in-app paths visited this session,
// so "back" returns to the screen the user came from; when there is none (the
// app opened straight on a screen, from a push or a shared link) it goes up to
// the screen's natural parent instead of leaving the app.

/** Screens with no back button: home, and the screens before signing in. */
const NO_BACK = ["/login", "/auth/", "/kid-login", "/offline", "/s/", "/join/", "/email-off/", "/legal/"];

export function showsBack(pathname: string): boolean {
  if (pathname === "/") return false;
  return !NO_BACK.some((p) => pathname.startsWith(p));
}

/** Screens a parent reaches from "עוד" go back up to it; the rest go home. */
const UNDER_MORE = [
  "/recommend", "/map", "/phrasebook", "/documents", "/messages", "/podcast",
  "/facts", "/jar", "/options", "/checklists", "/pocket", "/kids", "/learning",
  "/friends", "/guests", "/notifications", "/ready", "/visas", "/settings",
  "/stories", "/memory-book", "/stats", "/emergency",
];

export function parentOf(pathname: string, role: string | undefined): string {
  if (pathname.startsWith("/guests/")) return "/guests";
  if (role === "owner" && UNDER_MORE.some((p) => pathname === p || pathname.startsWith(`${p}/`))) return "/more";
  return "/";
}

/**
 * Next visit in the stack: a step back to the path right below the top pops
 * it (the browser's own back or swipe), anything else is pushed. A repeat of
 * the top is ignored. Capped so a long session never grows it unbounded.
 */
export function nextStack(stack: string[], pathname: string): string[] {
  if (stack[stack.length - 1] === pathname) return stack;
  if (stack[stack.length - 2] === pathname) return stack.slice(0, -1);
  return [...stack, pathname].slice(-50);
}
