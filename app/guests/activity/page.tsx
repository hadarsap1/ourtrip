import { GuestActivityScreen } from "@/components/guests/GuestActivityScreen";
import type { Metadata } from "next";
import { strings } from "@/lib/strings";

export const metadata: Metadata = { title: strings.pageTitles.guestActivity };

export default function GuestActivityPage() {
  return <GuestActivityScreen />;
}
