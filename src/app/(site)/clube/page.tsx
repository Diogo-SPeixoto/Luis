import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarHeart, Car, Check, Sparkles, Stamp, Tent } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getActiveSubscription, getClubPlans, getPublishedProperties } from "@/lib/queries";
import { planCoversProperty } from "@/lib/club";
import { cn, parseJsonArray } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { fmt, pl } from "@/i18n/config";
import { tr, type Dictionary } from "@/i18n/dictionaries";
import { brlL } from "@/i18n/format";
import { subscribe } from "@/actions/club";
import { ButtonLink, Container, Skeleton } from "@/components/ui";
import { ActionButton } from "@/components/action-button";

export const metadata: Metadata = {
  title: "Clube Natura",
  description: "Assinatura de viagens: uma escapada por mês numa casa diferente em São Gonçalo do Rio Preto.",
};

const HERO = "https://images.unsplash.com/photo-1542718610-a1d656d1884c?auto=format&fit=crop&w=2400&q=80";

export default function ClubPage() {
  return (
    <Suspense fallback={<Container className="pt-6"><Skeleton className="h-[520px] rounded-[28px]" /></Container>}>
      <Club />
    </Suspense>
  );
}

async function Club() {
  const { t } = await getI18n();
  const C = t.club;
  return (
    <>
      <section className="pt-4 sm:pt-6">
        <Container>
          <div className="relative overflow-hidden rounded-[28px]">
            <Image src={HERO} alt={C.heroAlt} fill priority sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
            <div className="relative max-w-2xl px-6 py-20 text-white sm:px-12 sm:py-28">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur">
                <Sparkles className="h-4 w-4" /> {C.eyebrow}
              </p>
              <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">{C.title}</h1>
              <p className="mt-4 text-lg text-white/90">{C.text}</p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="#planos" variant="accent" size="lg">
                  {C.seePlans}
                </ButtonLink>
                <ButtonLink href="#como-funciona" size="lg" className="bg-white/15 text-white backdrop-blur hover:bg-white/25">
                  {C.how}
                </ButtonLink>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="como-funciona" className="mt-20 scroll-mt-24">
        <Container>
          <h2 className="text-3xl font-bold tracking-tight">{C.how}</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {C.steps.map((step, i) => ({ ...step, icon: [CalendarHeart, Tent, Car, Stamp][i] ?? Stamp })).map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="rounded-2xl border border-line p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-50">
                    <Icon className="h-5 w-5 text-forest-700" strokeWidth={1.8} />
                  </span>
                  <span className="text-3xl font-bold text-forest-100">{i + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="planos" className="mt-20 scroll-mt-24 bg-sand-50 py-16 sm:py-20">
        <Container>
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">{C.choosePlan}</h2>
            <p className="mt-3 text-muted sm:text-lg">{C.choosePlanText}</p>
          </div>
          <Suspense fallback={<Skeleton className="mt-10 h-[560px]" />}>
            <Plans t={t} />
          </Suspense>
        </Container>
      </section>

      <section className="mt-20">
        <Container>
          <Suspense fallback={<Skeleton className="h-72" />}>
            <Passport t={t} />
          </Suspense>
        </Container>
      </section>

      <section className="mt-20">
        <Container className="max-w-3xl">
          <h2 className="text-3xl font-bold tracking-tight">{C.faq}</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {C.faqItems.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <span className="text-xl text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-ink/80">{a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}



async function Plans({ t }: { t: Dictionary }) {
  const C = t.club;
  const { locale } = await getI18n();
  const [plans, user, properties] = await Promise.all([getClubPlans(), getCurrentUser(), getPublishedProperties()]);
  const subscription = await getActiveSubscription(user?.id);

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-3">
      {plans.map((plan) => {
        const perks = parseJsonArray(plan.perks);
        const covered = properties.filter((p) => planCoversProperty(plan, p.pricePerNight));
        // Quanto custariam as mesmas escapadas no preço normal (média das casas do plano)
        const avgTrip = covered.length
          ? covered.reduce((s, p) => s + p.pricePerNight * plan.nightsPerCredit + p.cleaningFee, 0) / covered.length
          : 0;
        const yearValue = Math.round(avgTrip * plan.creditsPerYear);
        const yearPrice = plan.monthlyPrice * 12;
        const isCurrent = subscription?.planId === plan.id;
        return (
          <div
            key={plan.id}
            className={cn(
              "relative flex flex-col rounded-3xl bg-white p-7",
              plan.highlighted ? "shadow-xl ring-2 ring-forest-600" : "ring-1 ring-line",
            )}
          >
            {plan.highlighted && (
              <span className="absolute -top-3 left-7 rounded-full bg-forest-700 px-3 py-1 text-xs font-semibold text-white">{C.popular}</span>
            )}
            <h3 className="text-xl font-semibold">{plan.name}</h3>
            <p className="mt-1 min-h-10 text-sm text-muted">{plan.tagline}</p>
            <p className="mt-5">
              <span className="text-4xl font-bold tracking-tight">{brlL(plan.monthlyPrice, locale)}</span>
              <span className="text-muted">{C.month}</span>
            </p>
            <p className="mt-1 text-xs text-muted">{fmt(C.commitment, { n: plan.commitmentMonths })}</p>
            {plan.creditsPerYear > 0 && yearValue > yearPrice && (
              <p className="mt-4 rounded-xl bg-forest-50 px-3 py-2 text-sm text-forest-800">
                {fmt(C.worth, {
                  escapes: pl(plan.creditsPerYear, C.escapes_one, C.escapes_other),
                  value: brlL(yearValue, locale),
                  pct: Math.round((1 - yearPrice / yearValue) * 100),
                })}
              </p>
            )}
            <ul className="mt-6 flex-1 space-y-3 text-sm">
              {perks.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> {p}
                </li>
              ))}
              {plan.creditsPerYear > 0 && (
                <li className="flex gap-2.5 text-muted">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> {fmt(C.housesInPlan, { houses: pl(covered.length, t.common.houses_one, t.common.houses_other) })}
                </li>
              )}
            </ul>
            <div className="mt-7">
              {isCurrent ? (
                <ButtonLink href="/minha-assinatura" variant="outline" className="w-full">
                  {C.current}
                </ButtonLink>
              ) : subscription ? (
                <p className="text-center text-sm text-muted">{fmt(C.alreadyMember, { plan: subscription.plan.name })}</p>
              ) : (
                <ActionButton action={subscribe.bind(null, plan.id)} variant={plan.highlighted ? "accent" : "primary"} size="lg" className="w-full">
                  {fmt(C.subscribe, { plan: plan.name })}
                </ActionButton>
              )}
            </div>
          </div>
        );
      })}
      <p className="text-sm text-muted lg:col-span-3">{C.demo}</p>
    </div>
  );
}

async function Passport({ t }: { t: Dictionary }) {
  const C = t.club;
  const { locale } = await getI18n();
  const properties = await getPublishedProperties();
  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">{C.passport}</p>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">{C.houses}</h2>
          <p className="mt-2 max-w-2xl text-muted">{C.housesText}</p>
        </div>
        <Link href="/hospedagens" className="text-sm font-semibold underline">
          {C.seeAll}
        </Link>
      </div>
      <div className="scrollbar-none -mx-4 mt-6 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-6">
        {properties.map((p) => (
          <Link key={p.id} href={`/hospedagens/${p.slug}`} className="group w-40 shrink-0 sm:w-auto">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-sand-100">
              {p.images[0] && <Image src={p.images[0].url} alt={p.title} fill sizes="200px" className="object-cover transition-transform group-hover:scale-105" />}
            </div>
            <p className="mt-2 text-sm font-semibold leading-snug">{p.title}</p>
            <p className="text-xs text-muted">
              {tr(t.categories, p.type.name)} · {brlL(p.pricePerNight, locale)}
              {C.perNight}
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
