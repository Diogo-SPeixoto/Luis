import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ButtonLink, CardGridSkeleton, Container, EmptyState } from "@/components/ui";
import { PropertyCard } from "@/components/site/cards";
import { getI18n } from "@/i18n/server";

export const metadata: Metadata = { title: "Favoritos" };

export default function FavoritesPage() {
  return (
    <Container className="pt-10">
      <Suspense fallback={<CardGridSkeleton count={4} />}>
        <Favorites />
      </Suspense>
    </Container>
  );
}

async function Favorites() {
  await connection();
  const user = await requireUser(undefined, "/favoritos");
  const { t } = await getI18n();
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

  return (
    <>
      <h1 className="text-3xl font-bold tracking-tight">{t.favorites.title}</h1>
      <div className="mt-8">
        {favorites.length === 0 ? (
          <EmptyState
            title={t.favorites.emptyTitle}
            text={t.favorites.emptyText}
            action={<ButtonLink href="/hospedagens">{t.favorites.explore}</ButtonLink>}
          />
        ) : (
          <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {favorites.map((f) => (
              <PropertyCard key={f.propertyId} property={f.property} favorited />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
