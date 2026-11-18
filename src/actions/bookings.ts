"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { nightsBetween } from "@/lib/format";
import { getActiveSubscription } from "@/lib/queries";
import { clubContext } from "@/lib/club-server";
import { computeQuote, creditEligibility, isoDay } from "@/lib/club";
import { estimateTrip, findOriginCity } from "@/lib/geo";
import { saveOrigin } from "./engagement";

export type BookingState = { error?: string; needsLogin?: boolean; bookingId?: string; club?: boolean } | undefined;

const schema = z.object({
  propertyId: z.string().min(1),
  checkIn: z.coerce.date(),
  checkOut: z.coerce.date(),
  guests: z.coerce.number().int().min(1),
  origin: z.string().trim().min(2, "Conte de qual cidade vocês vão sair.").max(80),
  message: z.string().trim().max(1000).optional(),
  experienceIds: z.array(z.string()).default([]),
  kitIds: z.array(z.string()).default([]),
  useCredit: z.boolean(),
});

export async function createBooking(_prev: BookingState, formData: FormData): Promise<BookingState> {
  const user = await getCurrentUser();
  if (!user) return { needsLogin: true, error: "Entre na sua conta para enviar o pedido." };

  const parsed = schema.safeParse({
    propertyId: formData.get("propertyId"),
    checkIn: formData.get("checkIn"),
    checkOut: formData.get("checkOut"),
    guests: formData.get("guests"),
    origin: formData.get("origin") ?? "",
    message: formData.get("message") || undefined,
    experienceIds: formData.getAll("experienceIds"),
    kitIds: formData.getAll("kitIds"),
    useCredit: formData.get("useCredit") === "1",
  });
  if (!parsed.success) {
    const originIssue = parsed.error.issues.find((i) => i.path[0] === "origin");
    return { error: originIssue?.message ?? "Escolha as datas e o número de hóspedes." };
  }
  const data = parsed.data;

  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  const nights = nightsBetween(data.checkIn, data.checkOut);
  if (data.checkIn < today) return { error: "A data de chegada já passou." };
  if (nights < 1) return { error: "A saída precisa ser depois da chegada." };

  const property = await db.property.findUnique({ where: { id: data.propertyId }, include: { city: true } });
  if (!property || property.status !== "PUBLICADO") return { error: "Hospedagem indisponível." };
  if (data.guests > property.maxGuests) return { error: `Esta hospedagem recebe até ${property.maxGuests} pessoas.` };

  const conflict = await db.booking.findFirst({
    where: {
      propertyId: property.id,
      status: "CONFIRMADA",
      checkIn: { lt: data.checkOut },
      checkOut: { gt: data.checkIn },
    },
  });
  if (conflict) return { error: "Essas datas já estão reservadas. Tente outras." };

  // Preços sempre calculados no servidor
  const experiences = data.experienceIds.length
    ? await db.experience.findMany({ where: { id: { in: data.experienceIds }, status: "PUBLICADO" } })
    : [];
  const kits = data.kitIds.length ? await db.experienceKit.findMany({ where: { id: { in: data.kitIds }, status: "PUBLICADO" } }) : [];

  // Clube: descontos de membro e, se pedido, uso de um crédito (escapada)
  const subscription = await getActiveSubscription(user.id);
  let creditId: string | null = null;
  let clubNights = 0;
  if (data.useCredit) {
    const club = await clubContext(subscription);
    if (!club) return { error: "Você não tem uma assinatura ativa do clube." };
    const check = creditEligibility({
      plan: club.rules,
      property,
      checkIn: isoDay(data.checkIn),
      nights,
      guests: data.guests,
      credits: club.credits,
      visitedPropertyIds: club.visitedPropertyIds,
      eligiblePropertyIds: club.eligiblePropertyIds,
    });
    if (!check.ok) return { error: check.reason };
    creditId = check.credit.id;
    clubNights = check.coveredNights;
  }
  const member = subscription?.plan ?? null;
  const discount = (price: number, pct: number) => Math.round(price * (1 - pct / 100));
  const items = [
    ...experiences.map((e) => ({
      experienceId: e.id,
      participants: data.guests,
      price: discount(e.pricePerPerson * data.guests, member?.experienceDiscount ?? 0),
    })),
    ...kits.map((k) => ({ kitId: k.id, participants: data.guests, price: discount(k.price, member?.experienceDiscount ?? 0) })),
  ];
  const quote = computeQuote({
    pricePerNight: property.pricePerNight,
    cleaningFee: property.cleaningFee,
    nights,
    guests: data.guests,
    experiences: experiences.map((e) => ({ price: e.pricePerPerson })),
    kits: kits.map((k) => ({ price: k.price })),
    member,
    clubNights,
  });

  // Origem: guarda para o painel de gestão e para personalizar as próximas visitas
  const origin = findOriginCity(data.origin);
  const destination =
    property.latitude != null && property.longitude != null
      ? { lat: property.latitude, lng: property.longitude }
      : property.city.latitude != null && property.city.longitude != null
        ? { lat: property.city.latitude, lng: property.city.longitude }
        : null;

  const booking = await db.$transaction(async (tx) => {
    const created = await tx.booking.create({
      data: {
        propertyId: property.id,
        guestId: user.id,
        checkIn: data.checkIn,
        checkOut: data.checkOut,
        guests: data.guests,
        message: data.message,
        totalPrice: quote.total,
        clubNights: quote.clubNights,
        clubPayout: quote.ownerPayout,
        originCity: origin?.name ?? data.origin,
        originState: origin?.uf ?? null,
        distanceKm: origin && destination ? estimateTrip(origin, destination).km : null,
        items: { create: items },
      },
    });
    if (creditId) {
      // Só usa o crédito se ele ainda estiver livre (evita uso duplo em pedidos simultâneos)
      const updated = await tx.clubCredit.updateMany({ where: { id: creditId, bookingId: null }, data: { bookingId: created.id } });
      if (updated.count === 0) throw new Error("CREDIT_TAKEN");
    }
    return created;
  }).catch((e: Error) => {
    if (e.message === "CREDIT_TAKEN") return null;
    throw e;
  });
  if (!booking) return { error: "Esse crédito acabou de ser usado em outro pedido. Atualize a página." };

  await saveOrigin(data.origin);
  return { bookingId: booking.id, club: !!creditId };
}

/** Libera o crédito do clube quando a reserva não vai acontecer. */
async function releaseCredit(bookingId: string) {
  await db.clubCredit.updateMany({ where: { bookingId }, data: { bookingId: null } });
}

/** Proprietário (da casa) ou admin aceita/recusa um pedido. */
export async function respondToBooking(bookingId: string, decision: "CONFIRMADA" | "RECUSADA") {
  const user = await requireUser(["OWNER", "ADMIN"]);
  const booking = await db.booking.findUnique({ where: { id: bookingId }, include: { property: true } });
  if (!booking) throw new Error("Reserva não encontrada");
  if (user.role !== "ADMIN" && booking.property.ownerId !== user.id) throw new Error("Sem permissão");
  if (booking.status !== "PENDENTE") return;

  if (decision === "CONFIRMADA") {
    const conflict = await db.booking.findFirst({
      where: {
        id: { not: booking.id },
        propertyId: booking.propertyId,
        status: "CONFIRMADA",
        checkIn: { lt: booking.checkOut },
        checkOut: { gt: booking.checkIn },
      },
    });
    if (conflict) throw new Error("Já existe uma reserva confirmada nessas datas");
  }
  await db.booking.update({ where: { id: booking.id }, data: { status: decision } });
  if (decision === "RECUSADA") await releaseCredit(booking.id);
  refresh();
}

/** O próprio hóspede cancela um pedido ou reserva futura. */
export async function cancelBooking(bookingId: string) {
  const user = await requireUser();
  const booking = await db.booking.findUnique({ where: { id: bookingId } });
  if (!booking || booking.guestId !== user.id) throw new Error("Reserva não encontrada");
  if (!["PENDENTE", "CONFIRMADA"].includes(booking.status)) return;
  await db.booking.update({ where: { id: booking.id }, data: { status: "CANCELADA" } });
  await releaseCredit(booking.id);
  refresh();
}
