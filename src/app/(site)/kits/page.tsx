import type { Metadata } from "next";
import { Suspense } from "react";
import { getKits } from "@/lib/queries";
import { Container, EmptyState, Skeleton } from "@/components/ui";
import { KitCard } from "@/components/site/cards";

export const metadata: Metadata = { title: "Kits completos" };

export default function KitsPage() {
  return (
    <Container className="pt-10">
      <div className="max-w-2xl">
        <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Kits de experiências completas</h1>
        <p className="mt-3 text-muted sm:text-lg">
          Roteiros prontos com várias experiências combinadas, horários acertados com os parceiros e preço fechado por família.
        </p>
      </div>
      <Suspense fallback={<Skeleton className="mt-10 h-72 rounded-2xl" />}>
        <List />
      </Suspense>
    </Container>
  );
}

async function List() {
  const kits = await getKits();
  if (kits.length === 0) return <EmptyState title="Nenhum kit publicado ainda" />;
  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-2">
      {kits.map((k) => (
        <KitCard key={k.id} kit={k} />
      ))}
    </div>
  );
}
