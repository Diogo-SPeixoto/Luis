"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { addMonthsUTC, creditSchedule } from "@/lib/club";
import { slugify } from "@/lib/format";
import type { FormState } from "./properties";

/** Assinatura do clube. Na demo não há cobrança: a assinatura é ativada na hora. */
export async function subscribe(planId: string) {
  const user = await getCurrentUser();
  if (!user) redirect(`/entrar?next=${encodeURIComponent("/clube#planos")}`);
  const plan = await db.clubPlan.findUnique({ where: { id: planId } });
  if (!plan || !plan.active) throw new Error("Plano indisponível");
  const current = await db.subscription.findFirst({ where: { userId: user.id, status: "ATIVA", endsAt: { gt: new Date() } } });
  if (current) throw new Error("Você já tem uma assinatura ativa. Cancele a atual para trocar de plano.");

  const start = new Date();
  start.setUTCHours(0, 0, 0, 0);
  await db.subscription.create({
    data: {
      userId: user.id,
      planId: plan.id,
      startedAt: start,
      endsAt: addMonthsUTC(start, plan.commitmentMonths),
      monthlyPrice: plan.monthlyPrice,
      credits: { create: creditSchedule(start, plan.creditsPerYear, plan.creditValidityMonths) },
    },
  });
  redirect("/minha-assinatura?bemvindo=1");
}

/**
 * Cancela: o acesso segue até o fim do mês já pago. Créditos futuros (sem viagem marcada) são removidos.
 * A multa por quebra de fidelidade é tratada no contrato/cobrança (fora da demo).
 */
export async function cancelSubscription() {
  const user = await requireUser();
  const sub = await db.subscription.findFirst({
    where: { userId: user.id, status: "ATIVA", endsAt: { gt: new Date() }, canceledAt: null },
  });
  if (!sub) return;
  const now = new Date();
  let monthsElapsed = 0;
  while (addMonthsUTC(sub.startedAt, monthsElapsed + 1) <= now) monthsElapsed++;
  const endsAt = addMonthsUTC(sub.startedAt, monthsElapsed + 1);
  await db.$transaction([
    db.clubCredit.deleteMany({ where: { subscriptionId: sub.id, bookingId: null, availableFrom: { gte: endsAt } } }),
    db.subscription.update({ where: { id: sub.id }, data: { canceledAt: now, endsAt } }),
  ]);
  refresh();
}

// ---------- Planos (administração) ----------

const int = (min: number, max: number) => z.coerce.number().int().min(min).max(max);

const planSchema = z.object({
  name: z.string().trim().min(3, "Informe o nome do plano"),
  tagline: z.string().trim().min(5, "Escreva uma frase curta"),
  monthlyPrice: int(1, 100000),
  commitmentMonths: int(1, 36),
  creditsPerYear: int(0, 52),
  nightsPerCredit: int(0, 14),
  creditValidityMonths: int(1, 12),
  maxGuests: int(1, 30),
  maxNightlyPrice: int(0, 100000),
  lodgingDiscount: int(0, 90),
  experienceDiscount: int(0, 90),
  ownerPayoutRate: int(0, 100),
  perks: z.string(),
});

export async function savePlan(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const parsed = planSchema.safeParse(Object.fromEntries(Object.keys(planSchema.shape).map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `${String(i.path[0] ?? "")}: ${i.message}` };
  }
  const d = parsed.data;
  if (d.creditsPerYear > 0 && d.nightsPerCredit === 0) return { error: "Com escapadas, informe quantas noites cada uma cobre." };
  const data = {
    ...d,
    perks: JSON.stringify(
      d.perks
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean),
    ),
    weekendsIncluded: formData.get("weekendsIncluded") === "on",
    highlighted: formData.get("highlighted") === "on",
    active: formData.get("active") === "on",
  };
  if (id) {
    await db.clubPlan.update({ where: { id }, data });
  } else {
    const slug = slugify(d.name);
    if (await db.clubPlan.findUnique({ where: { slug } })) return { error: "Já existe um plano com esse nome" };
    const last = await db.clubPlan.findFirst({ orderBy: { position: "desc" } });
    await db.clubPlan.create({ data: { ...data, slug, position: (last?.position ?? -1) + 1 } });
  }
  refresh();
  return { ok: true };
}
