import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { BadgeCheck, Camera, Compass, Gift, Link2, Share2, Sparkles, UserPlus, Wallet } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCommunitySettings } from "@/lib/community/settings";
import { formatBps } from "@/lib/community/calc";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { ButtonLink, Container, Skeleton } from "@/components/ui";
import { JoinForm } from "@/components/community/client";

export const metadata: Metadata = {
  title: "Comunidade",
  description: "Nature Explore Comunidade: indique hospedagens e experiências e ganhe recompensas.",
};

const HERO = "https://images.unsplash.com/photo-1501555088652-021faa106b9b?auto=format&fit=crop&w=2400&q=80";
const STEP_ICONS = [UserPlus, Share2, Link2, Wallet];
const CATEGORY_ICONS = { EXPLORADOR: Compass, EMBAIXADOR: BadgeCheck, CRIADOR: Camera } as Record<string, typeof Compass>;

export default function CommunityLanding() {
  return (
    <Suspense fallback={<Container className="pt-6"><Skeleton className="h-[520px] rounded-[28px]" /></Container>}>
      <Landing />
    </Suspense>
  );
}

async function Landing() {
  const [{ t }, user, settings] = await Promise.all([getI18n(), getCurrentUser(), getCommunitySettings()]);
  const l = t.community.landing;
  const member = user ? await db.communityMember.findUnique({ where: { userId: user.id } }) : null;
  const isActiveMember = member && member.status !== "SAIU";

  return (
    <>
      <section className="pt-4 sm:pt-6">
        <Container>
          <div className="relative overflow-hidden rounded-[28px] bg-forest-800">
            <Image src={HERO} alt="" fill priority sizes="100vw" className="object-cover opacity-70" />
            <div className="absolute inset-0 bg-gradient-to-r from-forest-900/90 via-forest-900/60 to-transparent" />
            <div className="relative max-w-2xl px-6 py-16 text-white sm:px-12 sm:py-24">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur">
                <Sparkles className="h-4 w-4" /> {l.eyebrow}
              </p>
              <h1 className="mt-4 text-3xl font-bold leading-[1.1] tracking-tight sm:text-5xl">{l.title}</h1>
              <p className="mt-4 text-base text-white/90 sm:text-lg">{l.text}</p>
              <div className="mt-8 rounded-2xl bg-white p-5 text-ink shadow-xl sm:p-6">
                {isActiveMember ? (
                  <ButtonLink href="/minha-comunidade" variant="accent" size="lg" className="w-full sm:w-auto">
                    {l.goPanel}
                  </ButtonLink>
                ) : settings.programActive ? (
                  <JoinForm loggedIn={!!user} days={settings.attributionDays} />
                ) : (
                  <p className="text-sm text-muted">{l.closed}</p>
                )}
                <p className="mt-3 text-xs text-muted">{l.termsDraft}</p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section className="mt-16 sm:mt-20">
        <Container>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{l.how}</h2>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {l.steps.map((s, i) => {
              const Icon = STEP_ICONS[i] ?? Gift;
              return (
                <li key={s.title} className="rounded-2xl border border-line p-6">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-50">
                      <Icon className="h-5 w-5 text-forest-700" strokeWidth={1.8} />
                    </span>
                    <span className="text-3xl font-bold text-forest-100">{i + 1}</span>
                  </div>
                  <h3 className="mt-4 font-semibold">{s.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{fmt(s.text, { days: settings.attributionDays })}</p>
                </li>
              );
            })}
          </ol>

          <div className="mt-8 grid gap-4 rounded-2xl bg-clay-50 p-6 ring-1 ring-clay-100 sm:p-8 md:grid-cols-[auto_1fr] md:items-center">
            <p className="text-4xl font-bold tracking-tight text-clay-700">{formatBps(settings.rateBps)}</p>
            <div>
              <p className="font-semibold">{l.example}</p>
              <p className="mt-1 text-sm leading-relaxed text-ink/80">{l.exampleText}</p>
              <p className="mt-2 text-sm leading-relaxed text-ink/70">{l.exampleCampaign}</p>
            </div>
          </div>
        </Container>
      </section>

      <section className="mt-16 bg-sand-50 py-14 sm:mt-20 sm:py-16">
        <Container>
          <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">{l.categoriesTitle}</h2>
          <div className="mt-8 grid gap-4 md:grid-cols-3">
            {l.categories.map((c) => {
              const Icon = CATEGORY_ICONS[c.key] ?? Compass;
              return (
                <div key={c.key} className="rounded-2xl bg-white p-6 ring-1 ring-line">
                  <Icon className="h-6 w-6 text-clay-600" strokeWidth={1.6} />
                  <h3 className="mt-4 text-lg font-semibold">{c.title}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted">{c.text}</p>
                </div>
              );
            })}
          </div>
          <p className="mt-8 text-sm">
            <a href="/comunidade/regulamento" className="font-semibold underline">
              {l.terms}
            </a>
          </p>
        </Container>
      </section>
    </>
  );
}
