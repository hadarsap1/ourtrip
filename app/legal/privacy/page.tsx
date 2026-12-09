import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { strings } from "@/lib/strings";

// Public privacy policy for Google OAuth branding. Linked from nowhere in the app.
export const metadata: Metadata = {
  title: strings.legal.privacy.title,
  robots: { index: false, follow: false },
};

export default function PrivacyPage() {
  const p = strings.legal.privacy;
  return <LegalPage title={p.title} titleEn={p.titleEn} he={p.he} en={p.en} other={{ href: "/legal/terms", label: strings.legal.otherTerms }} />;
}
