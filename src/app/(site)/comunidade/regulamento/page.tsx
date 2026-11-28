import type { Metadata } from "next";
import { Suspense } from "react";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { moneyL } from "@/i18n/format";
import { getCommunitySettings } from "@/lib/community/settings";
import { formatBps } from "@/lib/community/calc";
import { TERMS } from "@/lib/community/terms";
import { TERMS_VERSION } from "@/lib/community/constants";
import { Container, Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Regulamento da Comunidade" };

export default function TermsPage() {
  return (
    <Container className="max-w-3xl pt-10">
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Terms />
      </Suspense>
    </Container>
  );
}

async function Terms() {
  const [{ t, locale }, settings] = await Promise.all([getI18n(), getCommunitySettings()]);
  const vars = {
    rate: formatBps(settings.rateBps),
    days: settings.attributionDays,
    minPayout: settings.minPayoutCents > 0 ? moneyL(settings.minPayoutCents, locale) : locale === "en" ? "no minimum" : "sem mínimo",
  };
  return (
    <article>
      <h1 className="text-3xl font-bold tracking-tight">{t.community.terms.title}</h1>
      <p className="mt-2 text-sm text-muted">{fmt(t.community.terms.version, { v: TERMS_VERSION })}</p>
      <p className="mt-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">{t.community.terms.draft}</p>
      <div className="mt-8 space-y-8">
        {TERMS[locale].map((s) => (
          <section key={s.title}>
            <h2 className="text-lg font-semibold">{s.title}</h2>
            {s.paragraphs.map((p, i) => (
              <p key={i} className="mt-2 leading-relaxed text-ink/85">
                {fmt(p, vars)}
              </p>
            ))}
          </section>
        ))}
      </div>
    </article>
  );
}
