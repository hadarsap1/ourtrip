"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { strings } from "@/lib/strings";
import { useMember } from "@/lib/useMember";

// Screens that are the parents' only. RLS already returns a kid or a guest
// nothing there; this only replaces an empty parent screen with a clear line
// when one is reached by URL (UX pass 14/10). Not a security boundary.
const OWNER_ONLY = [
  "/budget", "/documents", "/checklists", "/kids", "/guests", "/notifications",
  "/ready", "/visas", "/options", "/recommend", "/memory-book",
  "/learning",
];
// /pocket is not here: the kids' bar gets a "דמי כיס" tab when the pocketMoney
// flag is on, and the screen shows a kid their own row (pocket RLS). Listed, it
// sent a kid from their own tab to "reserved for parents" (QA 15/11/2026).
// what a guest can open at all (the guest home's tiles and tabs)
// /friends: a kid's friend's private chat (00110)
// /email-off: the daily email's own unsubscribe link (00101)
const GUEST_ALLOWED = ["/", "/stories", "/podcast", "/photos", "/messages", "/map", "/settings", "/jar", "/email-off", "/friends"];

// The sign-in screens are never gated, whoever the cached member is. A
// friend's tablet is a GUEST member (00110) that unlocks by PIN on /kid-login;
// with the guest still cached there, the PIN screen itself said "reserved for
// parents" and the friend could not get in (QA 01/12/2026).
// /legal: the privacy policy and terms (Google OAuth branding needs public URLs)
const NEVER_GATED = ["/kid-login", "/login", "/auth", "/offline", "/s", "/join", "/legal"];

function blocked(path: string, role: string): boolean {
  const under = (p: string) => path === p || path.startsWith(p + "/");
  if (NEVER_GATED.some(under)) return false;
  if (role === "guest") return !GUEST_ALLOWED.some((p) => (p === "/" ? path === "/" : under(p)));
  if (role === "kid") return OWNER_ONLY.some(under);
  return false;
}

export function RoleGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const { member } = useMember();
  if (!member || !blocked(pathname, member.role)) return <>{children}</>;
  return (
    <div className="mx-auto max-w-lg space-y-4 px-4 pt-16 text-center">
      <h1 className="ot-title">{strings.roleGate.title}</h1>
      <p className="text-ink-soft">{member.role === "kid" ? strings.roleGate.kidBody : strings.roleGate.guestBody}</p>
      <Link href="/" className="inline-flex min-h-11 items-center rounded-full bg-sea px-5 font-bold text-on-sea">
        {strings.roleGate.home}
      </Link>
    </div>
  );
}
