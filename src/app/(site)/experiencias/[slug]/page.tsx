import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Baby, Check, Clock, Gauge, Handshake, MapPin, PlayCircle } from "lucide-react";
import { getExperienceBySlug } from "@/lib/queries";
import { getCurrentUser } from "@/lib/auth";
import { getActiveSubscription } from "@/lib/queries";
import { VideoPlayer } from "@/components/site/video-player";
import { parseJsonArray } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { tr } from "@/i18n/dictionaries";
import { brlL, decimalL } from "@/i18n/format";

import { ButtonLink, Container, Skeleton } from "@/components/ui";

type Params = Promise<{ slug: string }>;

export default function ExperiencePage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <Container className="pt-8">
          <Skeleton className="h-[420px] rounded-3xl" />
        </Container>
      }
    >
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Params }) {
  const [{ slug }, { t, locale }] = await Promise.all([params, getI18n()]);
  const E = t.experiences;
  const exp = await getExperienceBySlug(slug);
  if (!exp || exp.status !== "PUBLICADO") notFound();
  const includes = parseJsonArray(exp.includes);
  const gallery = parseJsonArray(exp.gallery);
  const user = await getCurrentUser();
  const subscription = await getActiveSubscription(user?.id);
  const discount = subscription?.plan.experienceDiscount ?? 0;
  const kits = exp.kitItems.map((i) => i.kit).filter((k) => k.status === "PUBLICADO");

  const facts = [
    { icon: Clock, label: E.duration, value: fmt(t.common.hoursLong, { n: decimalL(exp.durationHours, locale) }) },
    { icon: Gauge, label: E.level, value: t.difficulty[exp.difficulty] ?? exp.difficulty },
    { icon: Baby, label: E.minAge, value: exp.minAge ? fmt(t.common.years, { n: exp.minAge }) : t.common.free },
    { icon: MapPin, label: E.meeting, value: exp.meetingPoint ?? t.common.toArrange },
  ];

  return (
    <Container className="pt-6 sm:pt-8">
      <div className="relative h-[340px] overflow-hidden rounded-3xl sm:h-[440px]">
        <Image src={exp.imageUrl} alt={exp.title} fill priority sizes="100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/65 to-transparent" />
        <div className="absolute bottom-0 p-6 text-white sm:p-10">
          <span className="rounded-full bg-white/95 px-3 py-1 text-xs font-semibold text-ink">
            {tr(t.categories, exp.category.name)}
          </span>
          <h1 className="mt-3 text-3xl font-bold tracking-tight sm:text-5xl">{exp.title}</h1>
          <p className="mt-2 max-w-2xl text-white/90 sm:text-lg">{exp.summary}</p>
          {exp.videoUrl && (
            <a
              href="#video"
              className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink shadow-lg transition-transform hover:scale-[1.02]"
            >
              <PlayCircle className="h-5 w-5 text-clay-600" /> {E.watch}
            </a>
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_340px] lg:gap-20">
        <div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {facts.map(({ icon: Icon, label, value }) => (
              <div key={label} className="rounded-xl border border-line p-4">
                <Icon className="h-5 w-5 text-forest-600" strokeWidth={1.6} />
                <p className="mt-2 text-xs text-muted">{label}</p>
                <p className="text-sm font-semibold">{value}</p>
              </div>
            ))}
          </div>

          <section className="mt-10">
            <h2 className="text-lg font-semibold">{E.how}</h2>
            <p className="mt-2 leading-relaxed text-ink/80">{exp.description}</p>
          </section>

          {exp.videoUrl && (
            <section id="video" className="mt-10 scroll-mt-28">
              <h2 className="flex items-center gap-2 text-lg font-semibold">
                <PlayCircle className="h-5 w-5 text-clay-600" /> {E.watchBefore}
              </h2>
              <p className="mt-1 text-sm text-muted">{E.watchText}</p>
              <div className="mt-4">
                <VideoPlayer url={exp.videoUrl} title={exp.title} poster={exp.imageUrl} watchLabel={E.watch} />
              </div>
            </section>
          )}

          {gallery.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">{E.photos}</h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {gallery.map((src) => (
                  <div key={src} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-sand-100">
                    <Image src={src} alt={exp.title} fill sizes="(max-width: 640px) 50vw, 25vw" className="object-cover" />
                  </div>
                ))}
              </div>
            </section>
          )}

          {includes.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">{E.included}</h2>
              <ul className="mt-3 grid gap-2.5 sm:grid-cols-2">
                {includes.map((i) => (
                  <li key={i} className="flex items-center gap-2.5 text-ink/85">
                    <Check className="h-4 w-4 text-forest-600" /> {i}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {exp.partnerName && (
            <section className="mt-10 flex items-center gap-4 rounded-2xl bg-sand-50 p-5">
              <Handshake className="h-8 w-8 shrink-0 text-clay-600" strokeWidth={1.4} />
              <div>
                <p className="font-semibold">{fmt(E.partner, { name: exp.partnerName })}</p>
                <p className="text-sm text-muted">{fmt(E.partnerText, { city: exp.city.name })}</p>
              </div>
            </section>
          )}

          {kits.length > 0 && (
            <section className="mt-10">
              <h2 className="text-lg font-semibold">{E.inKits}</h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {kits.map((k) => (
                  <Link key={k.id} href={`/kits/${k.slug}`} className="rounded-full border border-line px-4 py-2 text-sm font-medium hover:border-ink">
                    {k.title}
                  </Link>
                ))}
              </div>
            </section>
          )}
        </div>

        <aside>
          <div className="rounded-2xl border border-line p-6 shadow-[0_6px_24px_rgba(0,0,0,0.08)] lg:sticky lg:top-28">
            <p>
              <span className="text-2xl font-semibold">{brlL(exp.pricePerPerson, locale)}</span> <span className="text-muted">{t.common.perPersonLong}</span>
            </p>
            {discount > 0 && (
              <p className="mt-2 inline-block rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-800">
                {fmt(E.memberOff, { plan: subscription!.plan.name, pct: discount, price: brlL(Math.round(exp.pricePerPerson * (1 - discount / 100)), locale) })}
              </p>
            )}
            <p className="mt-3 text-sm leading-relaxed text-muted">
              {E.note}
            </p>
            <ButtonLink href="/hospedagens" variant="accent" size="lg" className="mt-5 w-full">
              {E.choose}
            </ButtonLink>
          </div>
        </aside>
      </div>
    </Container>
  );
}
