import "server-only";
import { connection } from "next/server";
import { db } from "./db";
import type { Prisma } from "@/generated/prisma/client";

// Todas as consultas rodam por requisição (connection()), para a demo
// sempre mostrar o que está no banco naquele momento.

const cardInclude = {
  images: { orderBy: { position: "asc" }, take: 5 },
  city: { select: { name: true, state: true, slug: true } },
  reviews: { select: { rating: true } },
  type: { select: { name: true, slug: true, icon: true } },
} satisfies Prisma.PropertyInclude;

export type PropertyCardData = Prisma.PropertyGetPayload<{ include: typeof cardInclude }>;

export function ratingOf(reviews: { rating: number }[]) {
  if (reviews.length === 0) return null;
  return Math.round((reviews.reduce((s, r) => s + r.rating, 0) / reviews.length) * 100) / 100;
}

export type PropertyFilters = {
  type?: string;
  guests?: number;
  maxPrice?: number;
  pet?: boolean;
  city?: string;
  checkIn?: Date;
  checkOut?: Date;
  suite?: boolean;
};

export async function getPublishedProperties(filters: PropertyFilters = {}) {
  await connection();
  const where: Prisma.PropertyWhereInput = { status: "PUBLICADO" };
  if (filters.type) where.type = { slug: filters.type };
  if (filters.suite) where.suites = { gte: 1 };
  if (filters.guests) where.maxGuests = { gte: filters.guests };
  if (filters.maxPrice) where.pricePerNight = { lte: filters.maxPrice };
  if (filters.pet) where.petFriendly = true;
  if (filters.city) where.city = { slug: filters.city };
  if (filters.checkIn && filters.checkOut) {
    // Esconde casas com reserva confirmada que se sobrepõe às datas
    where.bookings = {
      none: { status: "CONFIRMADA", checkIn: { lt: filters.checkOut }, checkOut: { gt: filters.checkIn } },
    };
  }
  return db.property.findMany({
    where,
    include: cardInclude,
    orderBy: [{ featured: "desc" }, { createdAt: "asc" }],
  });
}

export async function getPropertyBySlug(slug: string) {
  await connection();
  return db.property.findUnique({
    where: { slug },
    include: {
      images: { orderBy: { position: "asc" } },
      city: true,
      type: true,
      owner: { select: { id: true, name: true, avatarUrl: true, bio: true, createdAt: true } },
      reviews: { include: { user: { select: { name: true, avatarUrl: true } } }, orderBy: { createdAt: "desc" } },
      bookings: {
        where: { status: { in: ["CONFIRMADA", "PENDENTE"] }, checkOut: { gte: new Date() } },
        select: { checkIn: true, checkOut: true, status: true },
      },
    },
  });
}

export async function getExperiences(category?: string) {
  await connection();
  return db.experience.findMany({
    where: { status: "PUBLICADO", ...(category ? { category: { slug: category } } : {}) },
    include: { city: { select: { name: true } }, category: { select: { name: true, slug: true, icon: true } } },
    orderBy: { createdAt: "asc" },
  });
}

export async function getExperienceBySlug(slug: string) {
  await connection();
  return db.experience.findUnique({
    where: { slug },
    include: {
      city: true,
      category: true,
      kitItems: { include: { kit: true } },
    },
  });
}

const kitInclude = {
  items: { include: { experience: { include: { category: { select: { name: true } } } } }, orderBy: { day: "asc" } },
  property: { include: { images: { orderBy: { position: "asc" }, take: 1 } } },
  city: { select: { name: true, slug: true } },
} satisfies Prisma.ExperienceKitInclude;

export type KitData = Prisma.ExperienceKitGetPayload<{ include: typeof kitInclude }>;

export async function getKits() {
  await connection();
  return db.experienceKit.findMany({ where: { status: "PUBLICADO" }, include: kitInclude, orderBy: { createdAt: "asc" } });
}

export async function getKitBySlug(slug: string) {
  await connection();
  return db.experienceKit.findUnique({ where: { slug }, include: kitInclude });
}

export async function getCityBySlug(slug: string) {
  await connection();
  return db.city.findUnique({ where: { slug } });
}

export async function getCities() {
  await connection();
  return db.city.findMany({ orderBy: { name: "asc" } });
}

export async function getFavoriteIds(userId: string | undefined) {
  if (!userId) return new Set<string>();
  const favs = await db.favorite.findMany({ where: { userId }, select: { propertyId: true } });
  return new Set(favs.map((f) => f.propertyId));
}

export async function getCategories(kind: "HOSPEDAGEM" | "EXPERIENCIA") {
  await connection();
  return db.category.findMany({ where: { kind }, orderBy: [{ position: "asc" }, { name: "asc" }] });
}

export async function getClubPlans(includeInactive = false) {
  await connection();
  return db.clubPlan.findMany({
    where: includeInactive ? {} : { active: true },
    orderBy: [{ position: "asc" }, { monthlyPrice: "asc" }],
  });
}

/** Assinatura ativa do usuário com créditos (e as reservas ligadas a eles). */
export async function getActiveSubscription(userId: string | undefined) {
  if (!userId) return null;
  await connection();
  return db.subscription.findFirst({
    where: { userId, status: "ATIVA", endsAt: { gt: new Date() } },
    include: {
      plan: true,
      credits: {
        orderBy: { month: "asc" },
        include: {
          booking: {
            select: {
              id: true,
              status: true,
              checkIn: true,
              checkOut: true,
              propertyId: true,
              property: { select: { title: true, slug: true } },
            },
          },
        },
      },
    },
  });
}

export type ActiveSubscription = NonNullable<Awaited<ReturnType<typeof getActiveSubscription>>>;
