import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ButtonLink, CardGridSkeleton, Container, EmptyState } from "@/components/ui";
import { PropertyCard } from "@/components/site/cards";

export const metadata: Metadata = { title: "Favoritos" };

export default function FavoritesPage() {
  return (
    <Container className="pt-10">
      <h1 className="text-3xl font-bold tracking-tight">Favoritos</h1>
      <div className="mt-8">
        <Suspense fallback={<CardGridSkeleton count={4} />}>
          <Favorites />
        </Suspense>
      </div>
    </Container>
  );
}

async function Favorites() {
  await connection();
  const user = await requireUser(undefined, "/favoritos");
  const favorites = await db.favorite.findMany({
    where: { userId: user.id, property: { status: "PUBLICADO" } },
    include: {
      property: {
        include: {
          images: { orderBy: { position: "asc" }, take: 5 },
          city: { select: { name: true, state: true, slug: true } },
          reviews: { select: { rating: true } },
          type: { select: { name: true, slug: true, icon: true } },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  if (favorites.length === 0) {
    return (
      <EmptyState
        title="Você ainda não salvou nenhum lugar"
        text="Toque no coração das hospedagens para guardar as que mais gostou."
        action={<ButtonLink href="/hospedagens">Explorar hospedagens</ButtonLink>}
      />
    );
  }
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {favorites.map((f) => (
        <PropertyCard key={f.propertyId} property={f.property} favorited />
      ))}
    </div>
  );
}
