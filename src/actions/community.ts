"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser, requireUser } from "@/lib/auth";
import { getLocale } from "@/i18n/server";
import { dictionaries } from "@/i18n/dictionaries";
import { audit, convertCommission, joinCommunity, requestPayout, runCommunityMaintenance } from "@/lib/community/service";
import { PIX_KEY_TYPES } from "@/lib/community/constants";

// Ações do participante da Nature Explore Comunidade.
// Devolvem { error } (e não lançam) para a mensagem chegar ao usuário também em produção.

export type CommunityState = { error?: string; ok?: boolean } | undefined;

/** Mensagens do serviço são em português; em inglês, traduz as conhecidas. */
const EN_ERRORS: Record<string, string> = {
  "Você ainda não participa da Comunidade": "You're not part of the Community yet",
  "Sua participação está suspensa. Fale com a nossa equipe.": "Your participation is suspended. Please contact our team.",
  "Comissão não encontrada": "Commission not found",
  "Só comissões disponíveis podem ser convertidas": "Only available commissions can be converted",
  "Cadastre sua chave Pix antes de pedir o pagamento": "Save your Pix key before requesting payment",
  "Nenhuma comissão disponível para saque": "No commissions available for payout",
  "Suas comissões mudaram. Atualize a página.": "Your commissions changed. Refresh the page.",
  "O programa não está aceitando novas adesões no momento.": "The program is not accepting new members right now.",
};

async function errorMessage(e: unknown) {
  const msg = e instanceof Error ? e.message : "";
  const locale = await getLocale();
  if (locale === "en") {
    if (EN_ERRORS[msg]) return EN_ERRORS[msg];
    if (msg.startsWith("O valor mínimo para saque é")) return msg.replace("O valor mínimo para saque é", "The minimum payout is");
    return dictionaries.en.community.errors.generic;
  }
  return msg || dictionaries.pt.community.errors.generic;
}

export async function joinCommunityAction(_prev: CommunityState, formData: FormData): Promise<CommunityState> {
  const user = await getCurrentUser();
  const { t } = { t: dictionaries[await getLocale()] };
  if (!user) redirect("/entrar?next=/comunidade");
  if (formData.get("accept") !== "1") return { error: t.community.landing.mustAccept };
  try {
    await joinCommunity(user.id);
  } catch (e) {
    return { error: await errorMessage(e) };
  }
  redirect("/minha-comunidade");
}

const pixSchema = z
  .object({ type: z.enum(PIX_KEY_TYPES), key: z.string().trim().min(3).max(120) })
  .refine(({ type, key }) => {
    if (type === "CPF") return /^\d{11}$/.test(key.replace(/\D/g, ""));
    if (type === "EMAIL") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(key);
    if (type === "TELEFONE") return /^\+?\d{10,13}$/.test(key.replace(/[\s()-]/g, ""));
    return /^[0-9a-fA-F-]{32,36}$/.test(key);
  });

export async function savePixKey(_prev: CommunityState, formData: FormData): Promise<CommunityState> {
  const user = await requireUser();
  const t = dictionaries[await getLocale()];
  const parsed = pixSchema.safeParse({ type: formData.get("type"), key: formData.get("key") });
  if (!parsed.success) return { error: t.community.errors.pix };
  const member = await db.communityMember.findUnique({ where: { userId: user.id } });
  if (!member) return { error: t.community.errors.notMember };
  const key = parsed.data.type === "CPF" ? parsed.data.key.replace(/\D/g, "") : parsed.data.key;
  await db.communityMember.update({ where: { id: member.id }, data: { pixKeyType: parsed.data.type, pixKey: key } });
  await audit(db, user.id, "CHAVE_PIX_ALTERADA", "CommunityMember", member.id, { type: parsed.data.type });
  refresh();
  return { ok: true };
}

export async function requestPayoutAction(): Promise<CommunityState> {
  const user = await requireUser();
  try {
    await requestPayout(user.id, null);
  } catch (e) {
    return { error: await errorMessage(e) };
  }
  refresh();
  return { ok: true };
}

export async function convertCommissionAction(commissionId: string): Promise<CommunityState> {
  const user = await requireUser();
  try {
    await convertCommission(user.id, commissionId);
  } catch (e) {
    return { error: await errorMessage(e) };
  }
  refresh();
  return { ok: true };
}

const creatorSchema = z.object({
  links: z.string().trim().min(5).max(1000),
  audience: z.string().trim().max(60).default(""),
  niche: z.string().trim().max(200).default(""),
  about: z.string().trim().max(1500).default(""),
});

export async function applyCreator(_prev: CommunityState, formData: FormData): Promise<CommunityState> {
  const user = await requireUser();
  const t = dictionaries[await getLocale()];
  const member = await db.communityMember.findUnique({ where: { userId: user.id } });
  if (!member) return { error: t.community.errors.notMember };
  if (member.creatorStatus === "APROVADO" || member.creatorStatus === "PENDENTE") return { ok: true };
  const parsed = creatorSchema.safeParse({
    links: formData.get("links"),
    audience: formData.get("audience") ?? "",
    niche: formData.get("niche") ?? "",
    about: formData.get("about") ?? "",
  });
  if (!parsed.success) return { error: t.community.errors.generic };
  await db.communityMember.update({
    where: { id: member.id },
    data: { creatorStatus: "PENDENTE", creatorProfile: JSON.stringify(parsed.data) },
  });
  await audit(db, user.id, "CANDIDATURA_CRIADOR", "CommunityMember", member.id, {});
  refresh();
  return { ok: true };
}

export async function leaveCommunity(): Promise<CommunityState> {
  const user = await requireUser();
  const member = await db.communityMember.findUnique({ where: { userId: user.id } });
  if (!member) return { ok: true };
  await db.communityMember.update({ where: { id: member.id }, data: { status: member.status === "SUSPENSO" ? "SUSPENSO" : "SAIU" } });
  await audit(db, user.id, "SAIU_DO_PROGRAMA", "CommunityMember", member.id, {});
  redirect("/comunidade");
}

/** Atualiza liberações/vencimentos (a rotina também roda pela rota /api/comunidade/rotina). */
export async function refreshCommunity() {
  await requireUser();
  await runCommunityMaintenance();
  refresh();
}
