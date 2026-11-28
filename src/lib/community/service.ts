import "server-only";
import { db } from "../db";
import type { Prisma } from "@/generated/prisma/client";
import {
  addDays,
  allocateWallet,
  baseAfterRefund,
  bestCampaign,
  brlCents,
  campaignBonusRaw,
  cappedBonus,
  commissionCents,
  daysUntil,
  decideAttribution,
  eligibleBaseCents,
  randomCode,
  restoredBonusExpiry,
  type CampaignRule,
  type ClickCandidate,
} from "./calc";
import { getCommunitySettings } from "./settings";
import { TERMS_VERSION, type MemberCategory } from "./constants";

// Serviços da Nature Explore Comunidade. Toda movimentação de valor gera um WalletTransaction
// e toda ação administrativa gera um AuditLog.

type Tx = Prisma.TransactionClient;

const parseList = (s: string): string[] => {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
};

export function toCampaignRule(c: {
  id: string;
  status: string;
  startsAt: Date;
  endsAt: Date;
  audience: string;
  propertyIds: string;
  bonusType: string;
  bonusValue: number;
  minEligibleAmount: number;
}): CampaignRule {
  return { ...c, audience: parseList(c.audience), propertyIds: parseList(c.propertyIds) };
}

export async function audit(client: Tx | typeof db, actorId: string | null, action: string, entity: string, entityId: string | null, data: object = {}) {
  await client.auditLog.create({ data: { actorId, action, entity, entityId, data: JSON.stringify(data) } });
}

// ---------- Participantes ----------

/** Já fez alguma hospedagem concluída (confirmada, saída no passado e pagamento validado)? */
export async function hasCompletedStay(userId: string, now = new Date(), client: Tx | typeof db = db) {
  const n = await client.booking.count({
    where: { guestId: userId, status: "CONFIRMADA", checkOut: { lte: now }, paymentStatus: "VALIDADO" },
  });
  return n > 0;
}

async function uniqueCode(client: Tx | typeof db) {
  for (let i = 0; i < 20; i++) {
    const code = randomCode(i < 10 ? 6 : 8);
    if (!(await client.communityMember.findUnique({ where: { code } }))) return code;
  }
  throw new Error("Não foi possível gerar um código único");
}

/** Adesão ao programa (Explorador; Embaixador se já viveu uma hospedagem). Idempotente. */
export async function joinCommunity(userId: string, now = new Date()) {
  const existing = await db.communityMember.findUnique({ where: { userId } });
  if (existing) {
    if (existing.status === "SAIU") {
      return db.communityMember.update({
        where: { id: existing.id },
        data: { status: "ATIVO", termsVersion: TERMS_VERSION, termsAcceptedAt: now },
      });
    }
    return existing;
  }
  const settings = await getCommunitySettings();
  if (!settings.programActive) throw new Error("O programa não está aceitando novas adesões no momento.");
  const stayed = await hasCompletedStay(userId, now);
  const member = await db.communityMember.create({
    data: {
      userId,
      code: await uniqueCode(db),
      category: stayed && settings.autoAmbassador ? "EMBAIXADOR" : "EXPLORADOR",
      verifiedTraveler: stayed,
      ambassadorSince: stayed && settings.autoAmbassador ? now : null,
      ambassadorSource: stayed && settings.autoAmbassador ? "AUTO" : null,
      termsVersion: TERMS_VERSION,
      termsAcceptedAt: now,
    },
  });
  await audit(db, userId, "ADESAO", "CommunityMember", member.id, { category: member.category });
  return member;
}

// ---------- Rastreamento ----------

/** Registra um clique. Não conta cliques do próprio participante (nem de participante inativo). */
export async function recordClick(input: { code: string; visitorId: string; path: string; source: string; viewerUserId: string | null }) {
  const member = await db.communityMember.findUnique({ where: { code: input.code.toUpperCase() } });
  if (!member || member.status !== "ATIVO") return null;
  if (input.viewerUserId && input.viewerUserId === member.userId) return null;
  const settings = await getCommunitySettings();
  if (!settings.programActive) return null;
  return db.referralClick.create({
    data: { memberId: member.id, visitorId: input.visitorId.slice(0, 64), path: input.path.slice(0, 200), source: input.source },
  });
}

/** Ao criar conta: guarda quem indicou (se veio por um link válido e não for autoindicação). */
export async function recordSignupReferral(userId: string, clickId: string | null | undefined) {
  if (!clickId) return null;
  const click = await db.referralClick.findUnique({ where: { id: clickId }, include: { member: true } });
  if (!click || click.member.userId === userId || click.member.status !== "ATIVO") return null;
  const settings = await getCommunitySettings();
  if (Date.now() - click.createdAt.getTime() > settings.attributionDays * 86_400_000) return null;
  return db.referral.upsert({
    where: { referredUserId: userId },
    create: { memberId: click.memberId, referredUserId: userId, clickId: click.id, clickedAt: click.createdAt },
    update: {},
  });
}

async function clickCandidate(client: Tx, clickId: string | null | undefined): Promise<ClickCandidate | null> {
  if (!clickId) return null;
  const click = await client.referralClick.findUnique({ where: { id: clickId }, include: { member: true } });
  if (!click) return null;
  return {
    clickId: click.id,
    memberId: click.memberId,
    memberUserId: click.member.userId,
    memberActive: click.member.status === "ATIVO",
    clickedAt: click.createdAt,
  };
}

/**
 * Cria a comissão PENDENTE de uma reserva recém-criada (dentro da transação do pedido).
 * Retorna null quando não há indicação válida (ou a hospedagem não participa).
 */
export async function attributeBooking(
  tx: Tx,
  input: {
    bookingId: string;
    guestUserId: string;
    propertyId: string;
    referralEligible: boolean;
    cookieClickId: string | null;
    quote: { lodging: number; lodgingDiscount: number; cleaning: number; extras: number; total: number };
    walletUsedCents: number;
    now?: Date;
  },
) {
  const now = input.now ?? new Date();
  if (!input.referralEligible) return { commission: null, reason: "HOSPEDAGEM_NAO_PARTICIPA" as const };
  const settings = await getCommunitySettings(tx);
  const signup = await tx.referral.findUnique({ where: { referredUserId: input.guestUserId } });
  const decision = decideAttribution({
    guestUserId: input.guestUserId,
    now,
    windowDays: settings.attributionDays,
    lastClick: await clickCandidate(tx, input.cookieClickId),
    signupClick: signup
      ? ((await clickCandidate(tx, signup.clickId)) ?? {
          clickId: "",
          memberId: signup.memberId,
          memberUserId: (await tx.communityMember.findUniqueOrThrow({ where: { id: signup.memberId } })).userId,
          memberActive: true,
          clickedAt: signup.clickedAt,
        })
      : null,
  });
  if (!decision.ok) return { commission: null, reason: decision.reason };

  const base = eligibleBaseCents({
    lodging: input.quote.lodging,
    lodgingDiscount: input.quote.lodgingDiscount,
    cleaning: input.quote.cleaning,
    extras: input.quote.extras,
    totalPrice: input.quote.total,
    walletUsedCents: input.walletUsedCents,
    rules: settings,
  });
  if (base <= 0) return { commission: null, reason: "SEM_VALOR_ELEGIVEL" as const };

  const member = await tx.communityMember.findUniqueOrThrow({ where: { id: decision.memberId } });
  const campaigns = await tx.campaign.findMany({ where: { status: "ATIVA", startsAt: { lte: now }, endsAt: { gte: now } } });
  const campaign = bestCampaign(campaigns.map(toCampaignRule), {
    at: now,
    category: member.category,
    propertyId: input.propertyId,
    baseCents: base,
  });

  const commission = await tx.commission.create({
    data: {
      bookingId: input.bookingId,
      memberId: member.id,
      attributionSource: decision.source,
      clickId: decision.clickId || null,
      attributedAt: decision.clickedAt,
      rateBps: settings.rateBps,
      baseAmount: base,
      amount: commissionCents(base, settings.rateBps),
      campaignId: campaign?.id ?? null,
    },
  });
  await tx.walletTransaction.create({
    data: {
      userId: member.userId,
      bucket: "COMISSAO",
      type: "GERADA",
      amount: 0, // pendente: ainda não entra no saldo disponível
      description: `Comissão pendente de ${brlCents(commission.amount)} (aguarda hospedagem concluída e pagamento validado)`,
      commissionId: commission.id,
      bookingId: input.bookingId,
    },
  });
  return { commission, reason: null };
}

// ---------- Carteira ----------

export async function walletLots(userId: string, now = new Date(), client: Tx | typeof db = db) {
  const [bonus, credits] = await Promise.all([
    client.bonusLot.findMany({ where: { userId, status: "ATIVO", remaining: { gt: 0 }, expiresAt: { gt: now } }, orderBy: { expiresAt: "asc" } }),
    client.creditLot.findMany({ where: { userId, remaining: { gt: 0 } }, orderBy: { createdAt: "asc" } }),
  ]);
  return { bonus, credits };
}

export async function walletBalances(userId: string, now = new Date()) {
  const [{ bonus, credits }, member] = await Promise.all([walletLots(userId, now), db.communityMember.findUnique({ where: { userId } })]);
  const sums = member
    ? await db.commission.groupBy({ by: ["status"], where: { memberId: member.id }, _sum: { amount: true } })
    : [];
  const byStatus = (s: string) => sums.find((x) => x.status === s)?._sum.amount ?? 0;
  const creditTotal = credits.reduce((s, l) => s + l.remaining, 0);
  const bonusTotal = bonus.reduce((s, l) => s + l.remaining, 0);
  return {
    commission: {
      pending: byStatus("PENDENTE"),
      available: byStatus("DISPONIVEL"),
      requested: byStatus("SOLICITADO"),
      paid: byStatus("PAGO"),
      contested: byStatus("CONTESTADO"),
    },
    credits: creditTotal,
    bonus: bonusTotal,
    bonusLots: bonus,
    creditLots: credits,
    /** Poder de compra em reservas (créditos + bônus). Comissão em dinheiro fica à parte. */
    spendable: creditTotal + bonusTotal,
  };
}

/**
 * Usa Créditos/Bônus Nature numa reserva (dentro da transação do pedido).
 * Bônus que vencem antes são consumidos primeiro. Lança erro se o saldo mudou no meio do caminho.
 */
export async function applyWalletToBooking(tx: Tx, input: { userId: string; bookingId: string; requestCents: number; maxCents: number; now?: Date }) {
  const now = input.now ?? new Date();
  const { bonus, credits } = await walletLots(input.userId, now, tx);
  const plan = allocateWallet(Math.min(input.requestCents, input.maxCents), bonus, credits);
  for (const a of plan.allocations) {
    if (a.kind === "BONUS") {
      const r = await tx.bonusLot.updateMany({
        where: { id: a.lotId, status: "ATIVO", remaining: { gte: a.amount }, expiresAt: { gt: now } },
        data: { remaining: { decrement: a.amount } },
      });
      if (r.count === 0) throw new Error("WALLET_CHANGED");
      await tx.bonusLot.updateMany({ where: { id: a.lotId, remaining: 0 }, data: { status: "ESGOTADO" } });
    } else {
      const r = await tx.creditLot.updateMany({ where: { id: a.lotId, remaining: { gte: a.amount } }, data: { remaining: { decrement: a.amount } } });
      if (r.count === 0) throw new Error("WALLET_CHANGED");
    }
    await tx.walletTransaction.create({
      data: {
        userId: input.userId,
        bucket: a.kind === "BONUS" ? "BONUS" : "CREDITO",
        type: "USO",
        amount: -a.amount,
        description: a.kind === "BONUS" ? "Bônus Nature usado em reserva" : "Créditos Nature usados em reserva",
        bookingId: input.bookingId,
        bonusLotId: a.kind === "BONUS" ? a.lotId : null,
        creditLotId: a.kind === "CREDITO" ? a.lotId : null,
      },
    });
  }
  if (plan.total > 0) {
    await tx.booking.update({ where: { id: input.bookingId }, data: { walletBonusUsed: plan.bonusTotal, walletCreditUsed: plan.creditTotal } });
  }
  return plan;
}

/**
 * Devolve à carteira (mesma origem: crédito volta como crédito, bônus como bônus) uma fração do que
 * foi usado numa reserva. ratio = 1 no cancelamento total.
 */
export async function restoreWallet(tx: Tx, bookingId: string, ratio: number, now = new Date(), actorId: string | null = null) {
  const txs = await tx.walletTransaction.findMany({ where: { bookingId, bucket: { in: ["CREDITO", "BONUS"] } } });
  // Quanto de cada lote ainda está "usado" nesta reserva (uso − estornos anteriores)
  const net = new Map<string, { kind: "CREDITO" | "BONUS"; userId: string; used: number }>();
  for (const t of txs) {
    const lotId = t.bonusLotId ?? t.creditLotId;
    if (!lotId) continue;
    const cur = net.get(lotId) ?? { kind: t.bucket as "CREDITO" | "BONUS", userId: t.userId, used: 0 };
    cur.used += -t.amount; // USO é negativo, ESTORNO positivo
    net.set(lotId, cur);
  }
  const originalUsed = txs.filter((t) => t.type === "USO").reduce((s, t) => s + -t.amount, 0);
  let toRestoreTotal = Math.round(originalUsed * Math.min(1, Math.max(0, ratio)));
  const alreadyRestored = txs.filter((t) => t.type === "ESTORNO").reduce((s, t) => s + t.amount, 0);
  toRestoreTotal = Math.max(0, toRestoreTotal - alreadyRestored);

  let restored = 0;
  // Devolve primeiro os Créditos (sem vencimento) e depois os bônus, proporcionalmente ao saldo usado
  const entries = [...net.entries()].sort((a, b) => (a[1].kind === b[1].kind ? 0 : a[1].kind === "CREDITO" ? -1 : 1));
  for (const [lotId, info] of entries) {
    if (toRestoreTotal <= 0) break;
    const amount = Math.min(info.used, toRestoreTotal);
    if (amount <= 0) continue;
    if (info.kind === "CREDITO") {
      await tx.creditLot.update({ where: { id: lotId }, data: { remaining: { increment: amount } } });
    } else {
      const lot = await tx.bonusLot.findUniqueOrThrow({ where: { id: lotId } });
      await tx.bonusLot.update({
        where: { id: lotId },
        data: { remaining: { increment: amount }, status: "ATIVO", expiresAt: restoredBonusExpiry(lot.expiresAt, now) },
      });
    }
    await tx.walletTransaction.create({
      data: {
        userId: info.userId,
        bucket: info.kind,
        type: "ESTORNO",
        amount,
        description: info.kind === "CREDITO" ? "Créditos Nature devolvidos (cancelamento/reembolso)" : "Bônus Nature devolvido (cancelamento/reembolso)",
        bookingId,
        bonusLotId: info.kind === "BONUS" ? lotId : null,
        creditLotId: info.kind === "CREDITO" ? lotId : null,
        actorId,
      },
    });
    toRestoreTotal -= amount;
    restored += amount;
  }
  return restored;
}

/** Reserva recusada ou cancelada: devolve a carteira e cancela a comissão ainda não liberada. */
export async function closeBookingForCommunity(bookingId: string, reason: string, actorId: string | null = null, now = new Date()) {
  await db.$transaction(async (tx) => {
    await restoreWallet(tx, bookingId, 1, now, actorId);
    const c = await tx.commission.findUnique({ where: { bookingId }, include: { member: true } });
    if (c && ["PENDENTE", "DISPONIVEL", "CONTESTADO"].includes(c.status)) {
      await tx.commission.update({ where: { id: c.id }, data: { status: "CANCELADA", canceledAt: now, note: reason } });
      await tx.walletTransaction.create({
        data: {
          userId: c.member.userId,
          bucket: "COMISSAO",
          type: "CANCELADA",
          amount: c.status === "PENDENTE" ? 0 : -c.amount,
          description: `Comissão cancelada: ${reason}`,
          commissionId: c.id,
          bookingId,
          actorId,
        },
      });
    } else if (c && ["SOLICITADO", "PAGO", "CONVERTIDA"].includes(c.status)) {
      // Valor já entregue ao participante: não é retirado automaticamente. Fica para análise.
      await audit(tx, actorId, "CANCELAMENTO_APOS_LIBERACAO", "Commission", c.id, { reason, status: c.status });
    }
  });
}

// ---------- Pagamento, reembolso e liberação ----------

export async function validatePayment(bookingId: string, actorId: string, now = new Date()) {
  const b = await db.booking.findUnique({ where: { id: bookingId } });
  if (!b) throw new Error("Reserva não encontrada");
  if (b.status !== "CONFIRMADA") throw new Error("Só é possível validar o pagamento de reservas confirmadas");
  if (b.paymentStatus === "VALIDADO") return;
  await db.booking.update({ where: { id: bookingId }, data: { paymentStatus: "VALIDADO", paymentValidatedAt: now } });
  await audit(db, actorId, "PAGAMENTO_VALIDADO", "Booking", bookingId, { totalPrice: b.totalPrice });
  await releaseCommissions(now);
}

/**
 * Registra um reembolso em dinheiro (parcial ou total, valor acumulado em reais).
 * Recalcula a comissão proporcionalmente e devolve a carteira na mesma proporção.
 */
export async function registerRefund(bookingId: string, refundedTotalReais: number, actorId: string, now = new Date()) {
  const b = await db.booking.findUnique({ where: { id: bookingId }, include: { commission: { include: { member: true } } } });
  if (!b) throw new Error("Reserva não encontrada");
  const moneyPaidCents = b.totalPrice * 100 - b.walletCreditUsed - b.walletBonusUsed;
  const refundCents = Math.round(refundedTotalReais * 100);
  if (refundCents < b.refundedAmount * 100) throw new Error("O reembolso acumulado não pode diminuir");
  if (refundCents > Math.max(0, moneyPaidCents)) throw new Error("Reembolso maior que o valor pago em dinheiro");

  await db.$transaction(async (tx) => {
    await tx.booking.update({ where: { id: bookingId }, data: { refundedAmount: Math.round(refundedTotalReais), refundedAt: now } });
    const ratio = moneyPaidCents > 0 ? refundCents / moneyPaidCents : 1;
    await restoreWallet(tx, bookingId, ratio, now, actorId);

    const c = b.commission;
    if (c) {
      const newAmount = commissionCents(baseAfterRefund(c.baseAmount, moneyPaidCents, refundCents), c.rateBps);
      if (newAmount !== c.amount) {
        if (["PENDENTE", "DISPONIVEL", "CONTESTADO"].includes(c.status)) {
          const status = newAmount === 0 ? "CANCELADA" : c.status;
          await tx.commission.update({
            where: { id: c.id },
            data: { amount: newAmount, status, canceledAt: status === "CANCELADA" ? now : null, note: "Recalculada por reembolso" },
          });
          await tx.walletTransaction.create({
            data: {
              userId: c.member.userId,
              bucket: "COMISSAO",
              type: "AJUSTE",
              amount: c.status === "PENDENTE" ? 0 : newAmount - c.amount,
              description: `Comissão recalculada por reembolso: ${brlCents(c.amount)} → ${brlCents(newAmount)}`,
              commissionId: c.id,
              bookingId,
              actorId,
            },
          });
        } else {
          await audit(tx, actorId, "REEMBOLSO_APOS_LIBERACAO", "Commission", c.id, { de: c.amount, para: newAmount, status: c.status });
        }
      }
    }
    await audit(tx, actorId, "REEMBOLSO", "Booking", bookingId, { refundedTotalReais });
  });
}

/** Libera comissões de hospedagens concluídas com pagamento validado e concede bônus de campanha. */
export async function releaseCommissions(now = new Date()) {
  const ready = await db.commission.findMany({
    where: { status: "PENDENTE", booking: { status: "CONFIRMADA", checkOut: { lte: now }, paymentStatus: "VALIDADO" } },
    include: { booking: true, member: true },
  });
  let released = 0;
  for (const c of ready) {
    await db.$transaction(async (tx) => {
      const moneyPaid = c.booking.totalPrice * 100 - c.booking.walletCreditUsed - c.booking.walletBonusUsed;
      const base = baseAfterRefund(c.baseAmount, moneyPaid, c.booking.refundedAmount * 100);
      const amount = commissionCents(base, c.rateBps);
      const status = amount > 0 ? "DISPONIVEL" : "CANCELADA";
      const upd = await tx.commission.updateMany({
        where: { id: c.id, status: "PENDENTE" },
        data: { status, amount, releasedAt: status === "DISPONIVEL" ? now : null, canceledAt: status === "CANCELADA" ? now : null },
      });
      if (upd.count === 0) return;
      await tx.walletTransaction.create({
        data: {
          userId: c.member.userId,
          bucket: "COMISSAO",
          type: status === "DISPONIVEL" ? "LIBERADA" : "CANCELADA",
          amount: status === "DISPONIVEL" ? amount : 0,
          description: status === "DISPONIVEL" ? `Comissão liberada (${brlCents(amount)})` : "Comissão zerada por reembolso total",
          commissionId: c.id,
          bookingId: c.bookingId,
        },
      });
      if (status === "DISPONIVEL") {
        released++;
        if (c.campaignId) await grantCampaignBonus(tx, { commissionId: c.id, campaignId: c.campaignId, memberUserId: c.member.userId, baseCents: base, now });
      }
    });
  }
  return released;
}

async function grantCampaignBonus(tx: Tx, input: { commissionId: string; campaignId: string; memberUserId: string; baseCents: number; now: Date }) {
  const campaign = await tx.campaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) return null;
  const [spent, memberReceived] = await Promise.all([
    tx.bonusLot.aggregate({ where: { campaignId: campaign.id }, _sum: { amount: true } }),
    tx.bonusLot.aggregate({ where: { campaignId: campaign.id, userId: input.memberUserId }, _sum: { amount: true } }),
  ]);
  const value = cappedBonus(campaignBonusRaw(campaign, input.baseCents), {
    budget: campaign.budget,
    spent: spent._sum.amount ?? 0,
    perMemberCap: campaign.perMemberCap,
    memberReceived: memberReceived._sum.amount ?? 0,
  });
  if (value <= 0) {
    await audit(tx, null, "BONUS_NAO_CONCEDIDO_LIMITE", "Campaign", campaign.id, { commissionId: input.commissionId });
    return null;
  }
  const expiresAt = addDays(input.now, campaign.bonusValidityDays);
  const lot = await tx.bonusLot.create({
    data: {
      userId: input.memberUserId,
      campaignId: campaign.id,
      commissionId: input.commissionId,
      amount: value,
      remaining: value,
      grantedAt: input.now,
      expiresAt,
    },
  });
  await tx.walletTransaction.create({
    data: {
      userId: input.memberUserId,
      bucket: "BONUS",
      type: "CONCESSAO",
      amount: value,
      description: `Bônus Nature da campanha "${campaign.name}" · vence em ${expiresAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}`,
      bonusLotId: lot.id,
      commissionId: input.commissionId,
    },
  });
  return lot;
}

/** Concessão avulsa de bônus pela administração (campanha precisa existir; validade da campanha). */
export async function grantManualBonus(input: { userId: string; campaignId: string; amountCents: number; actorId: string; now?: Date }) {
  const now = input.now ?? new Date();
  const campaign = await db.campaign.findUnique({ where: { id: input.campaignId } });
  if (!campaign) throw new Error("Campanha não encontrada");
  if (campaign.status !== "ATIVA") throw new Error("A campanha não está ativa");
  if (input.amountCents <= 0) throw new Error("Informe um valor maior que zero");
  return db.$transaction(async (tx) => {
    const spent = await tx.bonusLot.aggregate({ where: { campaignId: campaign.id }, _sum: { amount: true } });
    const memberReceived = await tx.bonusLot.aggregate({ where: { campaignId: campaign.id, userId: input.userId }, _sum: { amount: true } });
    const value = cappedBonus(input.amountCents, {
      budget: campaign.budget,
      spent: spent._sum.amount ?? 0,
      perMemberCap: campaign.perMemberCap,
      memberReceived: memberReceived._sum.amount ?? 0,
    });
    if (value < input.amountCents) throw new Error("O valor passa do orçamento da campanha ou do limite por participante");
    const expiresAt = addDays(now, campaign.bonusValidityDays);
    const lot = await tx.bonusLot.create({
      data: { userId: input.userId, campaignId: campaign.id, amount: value, remaining: value, grantedAt: now, expiresAt },
    });
    await tx.walletTransaction.create({
      data: {
        userId: input.userId,
        bucket: "BONUS",
        type: "CONCESSAO",
        amount: value,
        description: `Bônus Nature da campanha "${campaign.name}" · vence em ${expiresAt.toLocaleDateString("pt-BR", { timeZone: "UTC" })}`,
        bonusLotId: lot.id,
        actorId: input.actorId,
      },
    });
    await audit(tx, input.actorId, "BONUS_MANUAL", "BonusLot", lot.id, { userId: input.userId, value });
    return lot;
  });
}

/** Vence bônus e registra avisos de 30 e 7 dias. */
export async function expireBonuses(now = new Date()) {
  const expired = await db.bonusLot.findMany({ where: { status: "ATIVO", expiresAt: { lte: now } } });
  for (const lot of expired) {
    await db.$transaction(async (tx) => {
      const upd = await tx.bonusLot.updateMany({ where: { id: lot.id, status: "ATIVO" }, data: { status: "EXPIRADO" } });
      if (upd.count === 0 || lot.remaining <= 0) return;
      await tx.walletTransaction.create({
        data: { userId: lot.userId, bucket: "BONUS", type: "EXPIRACAO", amount: -lot.remaining, description: "Bônus Nature vencido", bonusLotId: lot.id },
      });
    });
  }
  const active = await db.bonusLot.findMany({ where: { status: "ATIVO", remaining: { gt: 0 }, expiresAt: { gt: now, lte: addDays(now, 30) } } });
  for (const lot of active) {
    const days = daysUntil(lot.expiresAt, now);
    if (!lot.notice30At) await db.bonusLot.update({ where: { id: lot.id }, data: { notice30At: now } });
    if (days <= 7 && !lot.notice7At) await db.bonusLot.update({ where: { id: lot.id }, data: { notice7At: now } });
  }
  return expired.length;
}

/** Promove automaticamente a Embaixador quem concluiu a primeira hospedagem. */
export async function autoPromoteAmbassadors(now = new Date()) {
  const settings = await getCommunitySettings();
  const explorers = await db.communityMember.findMany({ where: { category: "EXPLORADOR", status: "ATIVO" } });
  let promoted = 0;
  for (const m of explorers) {
    if (!(await hasCompletedStay(m.userId, now))) continue;
    if (settings.autoAmbassador) {
      await db.communityMember.update({
        where: { id: m.id },
        data: { category: "EMBAIXADOR", verifiedTraveler: true, ambassadorSince: now, ambassadorSource: "AUTO" },
      });
      await audit(db, null, "PROMOCAO_AUTOMATICA", "CommunityMember", m.id, {});
      promoted++;
    } else if (!m.verifiedTraveler) {
      await db.communityMember.update({ where: { id: m.id }, data: { verifiedTraveler: true } });
    }
  }
  return promoted;
}

/** Rotina do programa (rodada ao abrir os painéis e pela rota /api/comunidade/rotina). */
export async function runCommunityMaintenance(now = new Date()) {
  // Reservas recusadas/canceladas que ainda têm comissão pendente (segurança extra)
  const orphan = await db.commission.findMany({
    where: { status: { in: ["PENDENTE"] }, booking: { status: { in: ["RECUSADA", "CANCELADA"] } } },
    select: { bookingId: true },
  });
  for (const o of orphan) await closeBookingForCommunity(o.bookingId, "Reserva não realizada", null, now);
  const released = await releaseCommissions(now);
  const expired = await expireBonuses(now);
  const promoted = await autoPromoteAmbassadors(now);
  return { released, expired, promoted, closed: orphan.length };
}

// ---------- Ações do participante ----------

async function activeMemberOf(userId: string) {
  const m = await db.communityMember.findUnique({ where: { userId } });
  if (!m) throw new Error("Você ainda não participa da Comunidade");
  if (m.status !== "ATIVO") throw new Error("Sua participação está suspensa. Fale com a nossa equipe.");
  return m;
}

/** Conversão voluntária de uma comissão disponível em Créditos Nature (1 para 1, sem vencimento). */
export async function convertCommission(userId: string, commissionId: string, now = new Date()) {
  const member = await activeMemberOf(userId);
  return db.$transaction(async (tx) => {
    const c = await tx.commission.findUnique({ where: { id: commissionId } });
    if (!c || c.memberId !== member.id) throw new Error("Comissão não encontrada");
    const upd = await tx.commission.updateMany({ where: { id: c.id, status: "DISPONIVEL" }, data: { status: "CONVERTIDA", convertedAt: now } });
    if (upd.count === 0) throw new Error("Só comissões disponíveis podem ser convertidas");
    const lot = await tx.creditLot.create({ data: { userId, commissionId: c.id, amount: c.amount, remaining: c.amount } });
    await tx.walletTransaction.createMany({
      data: [
        { userId, bucket: "COMISSAO", type: "CONVERSAO", amount: -c.amount, description: "Comissão convertida em Créditos Nature", commissionId: c.id, bookingId: c.bookingId },
        { userId, bucket: "CREDITO", type: "CONVERSAO", amount: c.amount, description: "Créditos Nature recebidos por conversão", commissionId: c.id, creditLotId: lot.id, bookingId: c.bookingId },
      ],
    });
    return lot;
  });
}

/** Pedido de Pix com as comissões disponíveis escolhidas (ou todas). */
export async function requestPayout(userId: string, commissionIds: string[] | null, now = new Date()) {
  const member = await activeMemberOf(userId);
  if (!member.pixKey || !member.pixKeyType) throw new Error("Cadastre sua chave Pix antes de pedir o pagamento");
  const settings = await getCommunitySettings();
  return db.$transaction(async (tx) => {
    const list = await tx.commission.findMany({
      where: { memberId: member.id, status: "DISPONIVEL", ...(commissionIds ? { id: { in: commissionIds } } : {}) },
    });
    const amount = list.reduce((s, c) => s + c.amount, 0);
    if (list.length === 0 || amount <= 0) throw new Error("Nenhuma comissão disponível para saque");
    if (amount < settings.minPayoutCents) throw new Error(`O valor mínimo para saque é ${brlCents(settings.minPayoutCents)}`);
    const payout = await tx.payout.create({
      data: { memberId: member.id, amount, pixKeyType: member.pixKeyType!, pixKey: member.pixKey!, requestedAt: now },
    });
    const upd = await tx.commission.updateMany({ where: { id: { in: list.map((c) => c.id) }, status: "DISPONIVEL" }, data: { status: "SOLICITADO", payoutId: payout.id } });
    if (upd.count !== list.length) throw new Error("Suas comissões mudaram. Atualize a página.");
    await tx.walletTransaction.create({
      data: { userId, bucket: "COMISSAO", type: "SOLICITADA", amount: -amount, description: `Pix solicitado (${list.length} comissões)`, payoutId: payout.id },
    });
    return payout;
  });
}

// ---------- Ações administrativas ----------

export async function markPayoutPaid(payoutId: string, receipt: string, actorId: string, now = new Date()) {
  if (!receipt.trim()) throw new Error("Informe o comprovante (id da transação Pix ou link)");
  await db.$transaction(async (tx) => {
    const p = await tx.payout.findUnique({ where: { id: payoutId }, include: { member: true } });
    if (!p || p.status !== "SOLICITADO") throw new Error("Pedido de saque não está aguardando pagamento");
    await tx.payout.update({ where: { id: p.id }, data: { status: "PAGO", paidAt: now, receipt: receipt.trim(), processedBy: actorId } });
    await tx.commission.updateMany({ where: { payoutId: p.id, status: "SOLICITADO" }, data: { status: "PAGO" } });
    await tx.walletTransaction.create({
      data: { userId: p.member.userId, bucket: "COMISSAO", type: "PAGA", amount: 0, description: `Pix de ${brlCents(p.amount)} pago`, payoutId: p.id, actorId },
    });
    await audit(tx, actorId, "PIX_PAGO", "Payout", p.id, { amount: p.amount, receipt });
  });
}

export async function rejectPayout(payoutId: string, reason: string, actorId: string) {
  await db.$transaction(async (tx) => {
    const p = await tx.payout.findUnique({ where: { id: payoutId }, include: { member: true } });
    if (!p || p.status !== "SOLICITADO") throw new Error("Pedido de saque não está aguardando pagamento");
    await tx.payout.update({ where: { id: p.id }, data: { status: "RECUSADO", adminNote: reason, processedBy: actorId } });
    await tx.commission.updateMany({ where: { payoutId: p.id, status: "SOLICITADO" }, data: { status: "DISPONIVEL", payoutId: null } });
    await tx.walletTransaction.create({
      data: { userId: p.member.userId, bucket: "COMISSAO", type: "RECUSADA", amount: p.amount, description: `Pix recusado: ${reason}`, payoutId: p.id, actorId },
    });
    await audit(tx, actorId, "PIX_RECUSADO", "Payout", p.id, { reason });
  });
}

/** Contestação (ex.: suspeita de fraude). Bloqueia saque/conversão até ser resolvida. */
export async function contestCommission(commissionId: string, reason: string, actorId: string) {
  const c = await db.commission.findUnique({ where: { id: commissionId }, include: { member: true } });
  if (!c || !["PENDENTE", "DISPONIVEL"].includes(c.status)) throw new Error("Só comissões pendentes ou disponíveis podem ser contestadas");
  await db.$transaction(async (tx) => {
    await tx.commission.update({ where: { id: c.id }, data: { status: "CONTESTADO", note: `${c.status}|${reason}` } });
    await tx.walletTransaction.create({
      data: { userId: c.member.userId, bucket: "COMISSAO", type: "CONTESTADA", amount: 0, description: `Comissão em análise: ${reason}`, commissionId: c.id, actorId },
    });
    await audit(tx, actorId, "COMISSAO_CONTESTADA", "Commission", c.id, { reason, previous: c.status });
  });
}

export async function resolveContest(commissionId: string, decision: "MANTER" | "CANCELAR", reason: string, actorId: string, now = new Date()) {
  const c = await db.commission.findUnique({ where: { id: commissionId }, include: { member: true } });
  if (!c || c.status !== "CONTESTADO") throw new Error("Comissão não está contestada");
  const previous = (c.note ?? "").split("|")[0] === "DISPONIVEL" ? "DISPONIVEL" : "PENDENTE";
  await db.$transaction(async (tx) => {
    if (decision === "MANTER") {
      await tx.commission.update({ where: { id: c.id }, data: { status: previous, note: `Contestação resolvida: ${reason}` } });
    } else {
      await tx.commission.update({ where: { id: c.id }, data: { status: "CANCELADA", canceledAt: now, note: `Cancelada após análise: ${reason}` } });
      await tx.walletTransaction.create({
        data: {
          userId: c.member.userId,
          bucket: "COMISSAO",
          type: "CANCELADA",
          amount: previous === "DISPONIVEL" ? -c.amount : 0,
          description: `Comissão cancelada após análise: ${reason}`,
          commissionId: c.id,
          actorId,
        },
      });
    }
    await audit(tx, actorId, "CONTESTACAO_RESOLVIDA", "Commission", c.id, { decision, reason });
  });
}

export async function setMemberCategory(memberId: string, category: MemberCategory, actorId: string, now = new Date()) {
  const m = await db.communityMember.findUnique({ where: { id: memberId } });
  if (!m) throw new Error("Participante não encontrado");
  await db.communityMember.update({
    where: { id: memberId },
    data: {
      category,
      ...(category === "EMBAIXADOR" && !m.ambassadorSince ? { ambassadorSince: now, ambassadorSource: "MANUAL" } : {}),
      ...(category === "CRIADOR" ? { creatorStatus: "APROVADO", creatorReviewedAt: now } : {}),
    },
  });
  await audit(db, actorId, "CATEGORIA_ALTERADA", "CommunityMember", memberId, { de: m.category, para: category });
}

export async function setCreatorDecision(memberId: string, decision: "APROVADO" | "RECUSADO" | "SUSPENSO", actorId: string, now = new Date()) {
  const m = await db.communityMember.findUnique({ where: { id: memberId } });
  if (!m) throw new Error("Participante não encontrado");
  const fallback = m.verifiedTraveler || m.ambassadorSince ? "EMBAIXADOR" : "EXPLORADOR";
  await db.communityMember.update({
    where: { id: memberId },
    data: {
      creatorStatus: decision,
      creatorReviewedAt: now,
      category: decision === "APROVADO" ? "CRIADOR" : m.category === "CRIADOR" ? fallback : m.category,
    },
  });
  await audit(db, actorId, `CRIADOR_${decision}`, "CommunityMember", memberId, {});
}

export async function setMemberStatus(memberId: string, status: "ATIVO" | "SUSPENSO", reason: string, actorId: string) {
  await db.communityMember.update({ where: { id: memberId }, data: { status } });
  await audit(db, actorId, status === "SUSPENSO" ? "PARTICIPANTE_SUSPENSO" : "PARTICIPANTE_REATIVADO", "CommunityMember", memberId, { reason });
}
