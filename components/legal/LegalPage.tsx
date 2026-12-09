import Link from "next/link";
import { strings } from "@/lib/strings";

type Section = { readonly h: string; readonly p: string };

type Props = {
  title: string;
  titleEn: string;
  he: readonly Section[];
  en: readonly Section[];
  other: { href: string; label: string };
};

// Shared body of /legal/privacy and /legal/terms: static, public, no trip data.
// Hebrew first (RTL), then the English version for Google's reviewers.
export function LegalPage({ title, titleEn, he, en, other }: Props) {
  const email = process.env.NEXT_PUBLIC_LEGAL_CONTACT_EMAIL?.trim();
  const t = strings.legal;
  return (
    <article className="mx-auto max-w-2xl space-y-8 px-5 py-10 leading-relaxed">
      <section className="space-y-4">
        <h1 className="ot-title">{strings.appName} · {title}</h1>
        <p className="text-sm text-ink-soft">{t.updated}</p>
        {he.map((s) => (
          <div key={s.h}>
            <h2 className="font-bold">{s.h}</h2>
            <p>{s.p}</p>
          </div>
        ))}
        <p>
          {t.contact} {email ? <a href={`mailto:${email}`} className="underline">{email}</a> : t.contactFallback}
        </p>
      </section>

      <section dir="ltr" lang="en" className="space-y-4 border-t border-line pt-8 text-left">
        <h1 className="ot-title">{titleEn}</h1>
        <p className="text-sm text-ink-soft">{t.updatedEn}</p>
        {en.map((s) => (
          <div key={s.h}>
            <h2 className="font-bold">{s.h}</h2>
            <p>{s.p}</p>
          </div>
        ))}
        <p>
          {t.contactEn} {email ? <a href={`mailto:${email}`} className="underline">{email}</a> : t.contactFallbackEn}
        </p>
      </section>

      <p className="pb-10 text-center">
        <Link href={other.href} className="inline-flex min-h-11 items-center px-3 underline">{other.label}</Link>
      </p>
    </article>
  );
}
