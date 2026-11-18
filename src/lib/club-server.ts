import "server-only";
import { db } from "./db";
import { isoDay, planCoversProperty, type CreditWindow, type PlanRules } from "./club";
import type { ActiveSubscription } from "./queries";

export type ClubContext = {
  planName: string;
  rules: PlanRules;
  credits: CreditWindow[];
  visitedPropertyIds: string[];
  eligiblePropertyIds: string[];
};

/** Dados do clube para o card de reserva (e para validar o pedido no servidor). */
export async function clubContext(sub: ActiveSubscription | null): Promise<ClubContext | null> {
  if (!sub) return null;
  const published = await db.property.findMany({ where: { status: "PUBLICADO" }, select: { id: true, pricePerNight: true } });
  return {
    planName: sub.plan.name,
    rules: sub.plan,
    credits: sub.credits
      .filter((c) => !c.bookingId)
      .map((c) => ({ id: c.id, month: c.month, from: isoDay(c.availableFrom), to: isoDay(c.expiresAt) })),
    visitedPropertyIds: sub.credits
      .filter((c) => c.booking && ["PENDENTE", "CONFIRMADA"].includes(c.booking.status))
      .map((c) => c.booking!.propertyId),
    eligiblePropertyIds: published.filter((p) => planCoversProperty(sub.plan, p.pricePerNight)).map((p) => p.id),
  };
}
