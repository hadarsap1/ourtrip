"use client";
// THROWAWAY preview of the kid home for a 390px screenshot; never merged.
import { KidHome } from "@/components/today/KidHome";
import type { Member } from "@/lib/types";
export default function Preview() {
  const member = { id: "00000000-0000-0000-0000-000000000000", display_name: "אלה", role: "kid" } as unknown as Member;
  return <KidHome member={member} tripId={null} data={null} weather={null} clock={new Date()} unreadWall={0} albumFresh={0} />;
}
