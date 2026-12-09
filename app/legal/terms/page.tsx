import type { Metadata } from "next";
import { LegalPage } from "@/components/legal/LegalPage";
import { strings } from "@/lib/strings";

// Public terms of service for Google OAuth branding. Linked from nowhere in the app.
export const metadata: Metadata = {
  title: strings.legal.terms.title,
  robots: { index: false, follow: false },
};

export default function TermsPage() {
  const t = strings.legal.terms;
  return <LegalPage title={t.title} titleEn={t.titleEn} he={t.he} en={t.en} other={{ href: "/legal/privacy", label: strings.legal.otherPrivacy }} />;
}
