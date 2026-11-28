import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Check, PartyPopper, Stamp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getActiveSubscription, getPublishedProperties } from "@/lib/queries";
import { creditState, planCoversProperty, type CreditState } from "@/lib/club";
import { cn, parseJsonArray } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { fmt, pl } from "@/i18n/config";
import { brlL, fullDateL, shortDateL } from "@/i18n/format";
import { cancelSubscription } from "@/actions/club";
import { ButtonLink, Container, EmptyState, Skeleton } from "@/components/ui";
import { ActionButton } from "@/components/action-button";

export const metadata: Metadata = { title: "Minha assinatura" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MySubscriptionPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="pt-10">
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

const STATE_STYLE: Record<CreditState, string> = {
  USADO: "bg-forest-700 text-white",
  AGUARDANDO: "bg-forest-50 text-forest-800 ring-1 ring-forest-200",
  DISPONIVEL: "bg-clay-50 text-clay-700 ring-1 ring-clay-200",
  EXPIRADO: "bg-sand-100 text-muted",
  FUTURO: "bg-white text-muted ring-1 ring-line",
};

async function Content({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser(undefined, "/minha-assinatura");
  const { t, locale } = await getI18n();
  const M = t.mySub;
  const fullDate = (d: Date) => fullDateL(d, locale);
  const shortDate = (d: Date) => shortDateL(d, locale);
  const [sp, sub, properties] = await Promise.all([searchParams, getActiveSubscription(user.id), getPublishedProperties()]);

  if (!sub) {
    return (
      <EmptyState
        title={M.noneTitle}
        text={M.noneText}
        action={<ButtonLink href="/clube">{M.know}</ButtonLink>}
      />
    );
  }

  const now = new Date();
  const plan = sub.plan;
  const credits = sub.credits.map((c) => ({ ...c, state: creditState(c, now) }));
  const available = credits.filter((c) => c.state === "DISPONIVEL");
  const visited = new Set(credits.filter((c) => c.state === "USADO" || c.state === "AGUARDANDO").map((c) => c.booking!.propertyId));
  const covered = properties.filter((p) => planCoversProperty(plan, p.pricePerNight));
  const perks = parseJsonArray(plan.perks);

  return (
    <div className="space-y-12">
      {sp.bemvindo && (
        <div className="flex items-start gap-4 rounded-2xl bg-forest-50 p-5 ring-1 ring-forest-100">
          <PartyPopper className="h-7 w-7 shrink-0 text-forest-700" />
          <div>
            <p className="font-semibold text-forest-900">{M.welcome}</p>
            <p className="text-sm text-forest-900/80">{M.welcomeText}</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">{t.club.eyebrow}</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{fmt(M.plan, { name: plan.name })}</h1>
          <p className="mt-2 text-muted">
            {fmt(M.since, { price: brlL(sub.monthlyPrice, locale), date: fullDate(sub.startedAt) })}
            {sub.canceledAt ? (
              <span className="font-medium text-red-700">{fmt(M.canceled, { date: fullDate(sub.endsAt) })}</span>
            ) : (
              <>{fmt(M.cycle, { date: fullDate(sub.endsAt) })}</>
            )}
          </p>
        </div>
        {plan.creditsPerYear > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">
              <span className="text-2xl font-semibold">{available.length}</span>{" "}
              <span className="text-muted">{available.length === 1 ? M.availableNow_one : M.availableNow_other}</span>
            </p>
            <ButtonLink href="/hospedagens?clube=1" variant="accent" size="lg">
              {M.chooseHouse}
            </ButtonLink>
          </div>
        )}
      </div>

      {plan.creditsPerYear > 0 && (
        <section>
          <h2 className="text-xl font-semibold">{M.yourEscapes}</h2>
          <p className="mt-1 text-sm text-muted">
            {fmt(M.rules, {
              window: plan.creditValidityMonths > 1 ? M.windowTwo : M.windowOne,
              nights: pl(plan.nightsPerCredit, t.common.nights_one, t.common.nights_other),
              n: plan.maxGuests,
              days: plan.weekendsIncluded ? M.anyDay : M.sunToWed,
            })}
          </p>
          <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {credits.map((c) => (
              <li key={c.id} className={cn("flex flex-col rounded-2xl p-4", STATE_STYLE[c.state])}>
                <span className="text-xs font-semibold uppercase tracking-wide opacity-80">{fmt(M.month, { n: c.month })}</span>
                <span className="mt-1 text-sm font-medium">
                  {shortDate(c.availableFrom)} – {shortDate(new Date(c.expiresAt.getTime() - 86_400_000))}
                </span>
                <span className="mt-3 text-xs font-semibold">{M.states[c.state]}</span>
                {c.booking && (
                  <Link href={`/hospedagens/${c.booking.property.slug}`} className="mt-1 line-clamp-2 text-xs underline">
                    {c.booking.property.title} · {shortDate(c.booking.checkIn)}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {plan.creditsPerYear > 0 && (
        <section>
          <div className="flex items-center gap-2">
            <Stamp className="h-5 w-5 text-clay-600" />
            <h2 className="text-xl font-semibold">{t.club.passport}</h2>
          </div>
          <p className="mt-1 text-sm text-muted">
            {fmt(M.stamped, { visited: visited.size, total: covered.length })}{" "}
            {visited.size < covered.length ? M.stampNext : M.stampDone}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {covered.map((p) => {
              const stamped = visited.has(p.id);
              return (
                <Link key={p.id} href={`/hospedagens/${p.slug}`} className="group">
                  <div className="relative aspect-square overflow-hidden rounded-2xl bg-sand-100">
                    {p.images[0] && (
                      <Image
                        src={p.images[0].url}
                        alt={p.title}
                        fill
                        sizes="200px"
                        className={cn("object-cover transition", stamped ? "" : "opacity-60 grayscale group-hover:opacity-100 group-hover:grayscale-0")}
                      />
                    )}
                    {stamped && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="-rotate-12 rounded-lg border-2 border-white bg-forest-700/85 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                          {M.stampLabel}
                        </span>
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold leading-snug">{p.title}</p>
                  <p className="text-xs text-muted">{stamped ? M.beenThere : M.toKnow}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-line p-6">
          <h2 className="font-semibold">{M.perks}</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {perks.map((p) => (
              <li key={p} className="flex gap-2.5 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-line p-6">
          <h2 className="font-semibold">{M.subscription}</h2>
          {sub.canceledAt ? (
            <p className="mt-2 text-sm text-muted">{fmt(M.canceledAt, { date: fullDate(sub.canceledAt), end: fullDate(sub.endsAt) })}</p>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">{M.cancelText}</p>
              <div className="mt-4">
                <ActionButton action={cancelSubscription} variant="danger" confirm={M.cancelConfirm}>
                  {M.cancel}
                </ActionButton>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
