import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { getCategories, getExperiences } from "@/lib/queries";
import { categoryIcon } from "@/lib/icons";
import { cn } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { tr } from "@/i18n/dictionaries";
import { CardGridSkeleton, Container, EmptyState } from "@/components/ui";
import { ExperienceCard } from "@/components/site/cards";

export const metadata: Metadata = { title: "Experiências" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function ExperiencesPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="pt-10">
      <Suspense fallback={<CardGridSkeleton />}>
        <List searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

async function List({ searchParams }: { searchParams: SearchParams }) {
  const [sp, { t }] = await Promise.all([searchParams, getI18n()]);
  const raw = typeof sp.categoria === "string" ? sp.categoria : "";
  const categories = await getCategories("EXPERIENCIA");
  const category = categories.find((c) => c.slug === raw)?.slug;
  const experiences = await getExperiences(category);

  const chip = (active: boolean) =>
    cn("shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors", active ? "border-ink bg-ink text-white" : "border-line hover:border-ink");

  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.experiences.title}</h1>
        <p className="mt-3 text-muted sm:text-lg">{t.experiences.subtitle}</p>
      </div>
      <div className="scrollbar-none mt-8 flex gap-2 overflow-x-auto border-b border-line pb-5">
        <Link href="/experiencias" className={chip(!category)}>
          {t.common.all}
        </Link>
        {categories.map((c) => {
          const Icon = categoryIcon(c.icon);
          return (
            <Link key={c.id} href={`/experiencias?categoria=${c.slug}`} className={cn(chip(category === c.slug), "inline-flex items-center gap-2")}>
              <Icon className="h-4 w-4" strokeWidth={1.8} />
              {tr(t.categories, c.name)}
            </Link>
          );
        })}
      </div>
      <div className="mt-8">
        {experiences.length === 0 ? (
          <EmptyState title={t.experiences.empty} text={t.experiences.emptyText} />
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {experiences.map((e) => (
              <ExperienceCard key={e.id} experience={e} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
