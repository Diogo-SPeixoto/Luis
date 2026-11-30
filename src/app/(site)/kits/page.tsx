import type { Metadata } from "next";
import { Suspense } from "react";
import { getKits } from "@/lib/queries";
import { Container, EmptyState, Skeleton } from "@/components/ui";
import { KitCard } from "@/components/site/cards";
import { getI18n } from "@/i18n/server";

export const metadata: Metadata = { title: "Kits completos" };

export default function KitsPage() {
  return (
    <Container className="pt-10">
      <Suspense fallback={<Skeleton className="mt-10 h-72 rounded-2xl" />}>
        <List />
      </Suspense>
    </Container>
  );
}

async function List() {
  const [kits, { t }] = await Promise.all([getKits(), getI18n()]);
  return (
    <>
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">{t.kits.title}</h1>
        <p className="mt-3 text-muted sm:text-lg">{t.kits.subtitle}</p>
      </div>
      {kits.length === 0 ? (
        <div className="mt-10">
          <EmptyState title={t.kits.empty} />
        </div>
      ) : (
        <div className="mt-10 grid gap-6 lg:grid-cols-2">
          {kits.map((k) => (
            <KitCard key={k.id} kit={k} />
          ))}
        </div>
      )}
    </>
  );
}
