"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  audit,
  contestCommission,
  grantManualBonus,
  markPayoutPaid,
  registerRefund,
  rejectPayout,
  resolveContest,
  runCommunityMaintenance,
  setCreatorDecision,
  setMemberCategory,
  setMemberStatus,
  validatePayment,
} from "@/lib/community/service";
import { getCommunitySettings, saveCommunitySettings } from "@/lib/community/settings";
import { CAMPAIGN_STATUSES, MEMBER_CATEGORIES, PARTNERSHIP_KINDS, PARTNERSHIP_STATUSES, type MemberCategory } from "@/lib/community/constants";

// Ações administrativas da Comunidade. Só ADMIN. Todas auditadas (AuditLog).

export type AdminState = { error?: string; ok?: boolean } | undefined;

const admin = () => requireUser(["ADMIN"]);

async function attempt(fn: () => Promise<unknown>): Promise<AdminState> {
  try {
    await fn();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Algo deu errado" };
  }
  refresh();
  return { ok: true };
}

/** Reais "1.234,56" / "1234.56" → centavos. */
function toCents(v: FormDataEntryValue | null) {
  const s = String(v ?? "").trim().replace(/\s|R\$/g, "");
  if (!s) return 0;
  const normalized = s.includes(",") ? s.replace(/\./g, "").replace(",", ".") : s;
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

/** "4,5" → 450 pontos-base */
function toBps(v: FormDataEntryValue | null) {
  const n = Number(String(v ?? "").trim().replace(",", "."));
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}

// ---------- Reservas: pagamento e reembolso ----------

export async function validatePaymentAction(bookingId: string) {
  const user = await admin();
  return attempt(() => validatePayment(bookingId, user.id));
}

export async function refundAction(bookingId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  const cents = toCents(formData.get("refunded"));
  if (!Number.isFinite(cents) || cents < 0) return { error: "Informe o valor reembolsado (total acumulado, em reais)" };
  return attempt(() => registerRefund(bookingId, cents / 100, user.id));
}

// ---------- Participantes ----------

export async function setCategoryAction(memberId: string, category: MemberCategory) {
  const user = await admin();
  if (!MEMBER_CATEGORIES.includes(category)) return { error: "Categoria inválida" };
  return attempt(() => setMemberCategory(memberId, category, user.id));
}

export async function creatorDecisionAction(memberId: string, decision: "APROVADO" | "RECUSADO" | "SUSPENSO") {
  const user = await admin();
  return attempt(() => setCreatorDecision(memberId, decision, user.id));
}

export async function memberStatusAction(memberId: string, status: "ATIVO" | "SUSPENSO") {
  const user = await admin();
  return attempt(() => setMemberStatus(memberId, status, status === "SUSPENSO" ? "Suspenso pela administração" : "Reativado", user.id));
}

export async function grantBonusAction(userId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  const cents = toCents(formData.get("amount"));
  const campaignId = String(formData.get("campaignId") ?? "");
  if (!Number.isFinite(cents) || cents <= 0) return { error: "Informe o valor do bônus" };
  if (!campaignId) return { error: "Escolha a campanha (a validade vem dela)" };
  return attempt(() => grantManualBonus({ userId, campaignId, amountCents: cents, actorId: user.id }));
}

const partnershipSchema = z.object({
  kind: z.enum(PARTNERSHIP_KINDS),
  title: z.string().trim().min(3).max(120),
  description: z.string().trim().max(1000).default(""),
  value: z.number().int().min(0).nullable(),
  status: z.enum(PARTNERSHIP_STATUSES).default("PROPOSTA"),
});

export async function createPartnershipAction(memberId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  const cents = toCents(formData.get("value"));
  const parsed = partnershipSchema.safeParse({
    kind: formData.get("kind"),
    title: formData.get("title"),
    description: formData.get("description") ?? "",
    value: Number.isFinite(cents) && cents > 0 ? cents : null,
    status: formData.get("status") || "PROPOSTA",
  });
  if (!parsed.success) return { error: "Preencha tipo e título" };
  return attempt(async () => {
    const p = await db.partnership.create({ data: { memberId, ...parsed.data } });
    await audit(db, user.id, "PARCERIA_CRIADA", "Partnership", p.id, parsed.data);
  });
}

export async function partnershipStatusAction(id: string, status: (typeof PARTNERSHIP_STATUSES)[number]) {
  const user = await admin();
  return attempt(async () => {
    await db.partnership.update({ where: { id }, data: { status } });
    await audit(db, user.id, "PARCERIA_STATUS", "Partnership", id, { status });
  });
}

// ---------- Financeiro ----------

export async function payoutPaidAction(payoutId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  return attempt(() => markPayoutPaid(payoutId, String(formData.get("receipt") ?? ""), user.id));
}

export async function payoutRejectAction(payoutId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) return { error: "Informe o motivo" };
  return attempt(() => rejectPayout(payoutId, reason, user.id));
}

export async function contestAction(commissionId: string, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  const reason = String(formData.get("reason") ?? "").trim();
  if (!reason) return { error: "Informe o motivo" };
  return attempt(() => contestCommission(commissionId, reason, user.id));
}

export async function resolveContestAction(commissionId: string, decision: "MANTER" | "CANCELAR") {
  const user = await admin();
  return attempt(() => resolveContest(commissionId, decision, decision === "MANTER" ? "Comissão mantida" : "Comissão cancelada", user.id));
}

export async function maintenanceAction() {
  await admin();
  return attempt(() => runCommunityMaintenance());
}

// ---------- Campanhas ----------

const campaignSchema = z
  .object({
    name: z.string().trim().min(3).max(120),
    description: z.string().trim().min(3).max(1000),
    conditions: z.string().trim().max(2000).default(""),
    audience: z.array(z.enum(MEMBER_CATEGORIES)),
    propertyIds: z.array(z.string()),
    bonusType: z.enum(["PERCENT", "FIXED"]),
    bonusValue: z.number().int().positive(),
    minEligibleAmount: z.number().int().min(0),
    startsAt: z.coerce.date(),
    endsAt: z.coerce.date(),
    bonusValidityDays: z.coerce.number().int().min(1).max(3650),
    budget: z.number().int().min(0),
    perMemberCap: z.number().int().min(0),
    status: z.enum(CAMPAIGN_STATUSES),
  })
  .refine((c) => c.endsAt > c.startsAt, { message: "O fim precisa ser depois do início", path: ["endsAt"] });

function parseCampaign(formData: FormData) {
  const bonusType = formData.get("bonusType") === "FIXED" ? "FIXED" : "PERCENT";
  const endsRaw = String(formData.get("endsAt") ?? "");
  return campaignSchema.safeParse({
    name: formData.get("name"),
    description: formData.get("description"),
    conditions: formData.get("conditions") ?? "",
    audience: formData.getAll("audience").map(String),
    propertyIds: formData.getAll("propertyIds").map(String),
    bonusType,
    bonusValue: bonusType === "FIXED" ? toCents(formData.get("bonusValue")) : toBps(formData.get("bonusValue")),
    minEligibleAmount: toCents(formData.get("minEligibleAmount")),
    startsAt: formData.get("startsAt"),
    endsAt: endsRaw ? `${endsRaw}T23:59:59.999Z` : undefined,
    bonusValidityDays: formData.get("bonusValidityDays"),
    budget: toCents(formData.get("budget")),
    perMemberCap: toCents(formData.get("perMemberCap")),
    status: formData.get("status") || "ATIVA",
  });
}

export async function saveCampaignAction(id: string | null, _prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  const parsed = parseCampaign(formData);
  if (!parsed.success) {
    const i = parsed.error.issues[0];
    return { error: `${String(i.path[0] ?? "")}: ${i.message}` };
  }
  const data = { ...parsed.data, audience: JSON.stringify(parsed.data.audience), propertyIds: JSON.stringify(parsed.data.propertyIds) };
  let savedId = id;
  try {
    if (id) {
      const before = await db.campaign.findUniqueOrThrow({ where: { id } });
      await db.campaign.update({ where: { id }, data });
      await audit(db, user.id, "CAMPANHA_EDITADA", "Campaign", id, { antes: before, depois: data });
    } else {
      const c = await db.campaign.create({ data });
      savedId = c.id;
      await audit(db, user.id, "CAMPANHA_CRIADA", "Campaign", c.id, data);
    }
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Erro ao salvar" };
  }
  redirect(`/admin/comunidade/campanhas/${savedId}`);
}

export async function campaignStatusAction(id: string, status: (typeof CAMPAIGN_STATUSES)[number]) {
  const user = await admin();
  return attempt(async () => {
    await db.campaign.update({ where: { id }, data: { status } });
    await audit(db, user.id, "CAMPANHA_STATUS", "Campaign", id, { status });
  });
}

// ---------- Configurações ----------

export async function saveSettingsAction(_prev: AdminState, formData: FormData): Promise<AdminState> {
  const user = await admin();
  const rateBps = toBps(formData.get("rate"));
  const days = Number(formData.get("attributionDays"));
  const minPayout = toCents(formData.get("minPayout"));
  if (!Number.isFinite(rateBps) || rateBps < 0 || rateBps > 5000) return { error: "Comissão entre 0% e 50%" };
  if (!Number.isInteger(days) || days < 1 || days > 365) return { error: "Janela de atribuição entre 1 e 365 dias" };
  if (!Number.isFinite(minPayout) || minPayout < 0) return { error: "Valor mínimo inválido" };
  const before = await getCommunitySettings();
  const next = {
    rateBps,
    attributionDays: days,
    includeCleaning: formData.get("includeCleaning") === "1",
    includeExtras: formData.get("includeExtras") === "1",
    minPayoutCents: minPayout,
    autoAmbassador: formData.get("autoAmbassador") === "1",
    programActive: formData.get("programActive") === "1",
  };
  await saveCommunitySettings(next);
  await audit(db, user.id, "CONFIGURACOES_ALTERADAS", "CommunitySettings", null, { antes: before, depois: next });
  refresh();
  return { ok: true };
}

export async function propertyEligibilityAction(propertyId: string, field: "referralEligible" | "walletEligible", value: boolean) {
  const user = await admin();
  return attempt(async () => {
    await db.property.update({ where: { id: propertyId }, data: { [field]: value } });
    await audit(db, user.id, "ELEGIBILIDADE_HOSPEDAGEM", "Property", propertyId, { [field]: value });
  });
}
