import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { getActiveSubscription, getCategories, getCities, getFavoriteIds, getPublishedProperties } from "@/lib/queries";
import { categoryIcon } from "@/lib/icons";
import { planCoversProperty } from "@/lib/club";
import { cn } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { fmt, pl } from "@/i18n/config";
import { tr } from "@/i18n/dictionaries";
import { dateRangeL } from "@/i18n/format";

import { CardGridSkeleton, Container, EmptyState, ButtonLink, Skeleton } from "@/components/ui";
import { PropertyCard } from "@/components/site/cards";
import { SearchBar } from "@/components/site/search-bar";
import { getOriginText } from "@/lib/origin";
import { municipioByLabel } from "@/lib/municipios";

export const metadata: Metadata = { title: "Hospedagens" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";
const isoDate = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(`${s}T00:00:00Z`) : undefined);

export default function PropertiesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="pt-8">
      <Suspense fallback={<Skeleton className="mx-auto h-[68px] max-w-4xl rounded-full" />}>
        <TopSearch />
      </Suspense>
      <Suspense fallback={<CardGridSkeleton />}>
        <Results searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function TopSearch() {
  const user = await getCurrentUser();
  const [cities, originText] = await Promise.all([getCities(), getOriginText(user)]);
  return (
    <div className="mx-auto max-w-4xl">
      <SearchBar
        compact
        withOrigin
        initialOrigin={municipioByLabel(originText)}
        cities={cities.map((c) => ({ slug: c.slug, name: `${c.name}, ${c.state}` }))}
      />
    </div>
  );
}

async function Results({ searchParams }: { searchParams: SearchParams }) {
  const [sp, { t, locale }] = await Promise.all([searchParams, getI18n()]);
  const L = t.listing;
  const tipo = str(sp.tipo);
  const types = await getCategories("HOSPEDAGEM");
  const type = types.find((t) => t.slug === tipo)?.slug;
  const suite = str(sp.suite) === "1";
  const clube = str(sp.clube) === "1";
  const guests = Number(str(sp.hospedes)) || undefined;
  const maxPrice = Number(str(sp.preco)) || undefined;
  const pet = str(sp.pet) === "1";
  const checkIn = isoDate(str(sp.checkIn));
  const checkOut = isoDate(str(sp.checkOut));
  const city = str(sp.cidade) || undefined;

  const [all, user] = await Promise.all([
    getPublishedProperties({ type, guests, maxPrice, pet, checkIn, checkOut, city, suite }),
    getCurrentUser(),
  ]);
  const [favorites, subscription] = await Promise.all([getFavoriteIds(user?.id), getActiveSubscription(user?.id)]);
  // "Casas do meu plano": só para membros com escapadas
  const clubPlan = subscription && subscription.plan.creditsPerYear > 0 ? subscription.plan : null;
  const properties = clube && clubPlan ? all.filter((p) => planCoversProperty(clubPlan, p.pricePerNight)) : all;

  // Mantém os demais filtros ao trocar um deles
  const withParam = (key: string, value: string | undefined) => {
    const p = new URLSearchParams();
    for (const [k, v] of Object.entries(sp)) if (typeof v === "string" && v) p.set(k, v);
    if (value) p.set(key, value);
    else p.delete(key);
    const q = p.toString();
    return `/hospedagens${q ? `?${q}` : ""}`;
  };

  // Datas e hóspedes seguem para a página da casa
  const carry = new URLSearchParams();
  if (checkIn && checkOut) {
    carry.set("checkIn", str(sp.checkIn));
    carry.set("checkOut", str(sp.checkOut));
  }
  if (guests) carry.set("hospedes", String(guests));
  const query = carry.toString() ? `?${carry.toString()}` : "";

  const chip = (activeChip: boolean) =>
    cn(
      "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
      activeChip ? "border-ink bg-ink text-white" : "border-line hover:border-ink",
    );

  return (
    <>
      <div className="mt-8 flex flex-col gap-4 border-b border-line pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div className="scrollbar-none flex gap-2 overflow-x-auto">
          <Link href={withParam("tipo", undefined)} className={chip(!type)}>
            {t.common.all}
          </Link>
          {types.map((c) => {
            const Icon = categoryIcon(c.icon);
            return (
              <Link key={c.id} href={withParam("tipo", c.slug)} className={cn(chip(type === c.slug), "inline-flex items-center gap-2")}>
                <Icon className="h-4 w-4" strokeWidth={1.8} />
                {tr(t.categories, c.plural || c.name)}
              </Link>
            );
          })}
        </div>
        <div className="scrollbar-none flex gap-2 overflow-x-auto">
          {clubPlan && (
            <Link href={withParam("clube", clube ? undefined : "1")} className={chip(clube)}>
              {L.myPlan}
            </Link>
          )}
          <Link href={withParam("suite", suite ? undefined : "1")} className={chip(suite)}>
            {L.withSuite}
          </Link>
          <Link href={withParam("pet", pet ? undefined : "1")} className={chip(pet)}>
            {L.pets}
          </Link>
          {[400, 600].map((v) => (
            <Link key={v} href={withParam("preco", maxPrice === v ? undefined : String(v))} className={chip(maxPrice === v)}>
              {fmt(L.upToPrice, { v })}
            </Link>
          ))}
        </div>
      </div>

      <p className="mt-6 text-sm text-muted">
        {pl(properties.length, t.common.properties_one, t.common.properties_other)}
        {checkIn && checkOut && fmt(L.available, { range: dateRangeL(checkIn, checkOut, locale) })}
        {guests && fmt(L.forPeople, { people: pl(guests, t.common.people_one, t.common.people_other) })}
      </p>

      <div className="mt-6">
        {properties.length === 0 ? (
          <EmptyState
            title={L.emptyTitle}
            text={L.emptyText}
            action={<ButtonLink href="/hospedagens" variant="outline">{L.clearFilters}</ButtonLink>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {properties.map((p, i) => (
              <PropertyCard key={p.id} property={p} favorited={favorites.has(p.id)} priority={i < 4} query={query} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
