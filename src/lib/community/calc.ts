// Regras de cálculo da Nature Explore Comunidade.
// Funções puras (sem banco): usadas no servidor, no navegador (prévia do checkout) e nos testes.
// Todos os valores da carteira estão em CENTAVOS.

const DAY = 86_400_000;

export type CommissionRules = {
  rateBps: number; // 450 = 4,5%
  attributionDays: number; // janela de atribuição após o clique
  includeCleaning: boolean; // taxa de limpeza entra na base?
  includeExtras: boolean; // experiências e kits entram na base?
};

export const DEFAULT_RULES: CommissionRules = {
  rateBps: 450,
  attributionDays: 30,
  includeCleaning: false,
  includeExtras: false,
};

/** "4,5%" a partir de pontos-base. */
export function formatBps(bps: number) {
  return `${(bps / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}

/**
 * Valor elegível (centavos) de uma reserva.
 * Base = hospedagem paga (noites − desconto de membro) [+ limpeza] [+ extras], conforme as regras,
 * limitada ao que foi efetivamente pago em dinheiro (créditos e bônus usados não geram comissão).
 */
export function eligibleBaseCents(input: {
  lodging: number; // reais: noites pagas antes do desconto
  lodgingDiscount: number; // reais
  cleaning: number; // reais
  extras: number; // reais: experiências + kits já com desconto
  totalPrice: number; // reais: total da reserva
  walletUsedCents: number;
  rules: Pick<CommissionRules, "includeCleaning" | "includeExtras">;
}) {
  const eligibleReais =
    input.lodging - input.lodgingDiscount + (input.rules.includeCleaning ? input.cleaning : 0) + (input.rules.includeExtras ? input.extras : 0);
  const moneyPaid = input.totalPrice * 100 - input.walletUsedCents;
  return Math.max(0, Math.min(eligibleReais * 100, moneyPaid));
}

export function commissionCents(baseCents: number, rateBps: number) {
  return Math.max(0, Math.round((baseCents * rateBps) / 10_000));
}

/**
 * Recalcula a base após reembolso em dinheiro (proporcional).
 * Ex.: pagou R$ 1.000, reembolso de R$ 250 → base cai 25%.
 */
export function baseAfterRefund(baseCents: number, moneyPaidCents: number, refundedCents: number) {
  if (moneyPaidCents <= 0) return 0;
  const ratio = Math.min(1, Math.max(0, refundedCents / moneyPaidCents));
  return Math.round(baseCents * (1 - ratio));
}

// ---------- Atribuição ----------

export type ClickCandidate = { clickId: string; memberId: string; memberUserId: string; memberActive: boolean; clickedAt: Date };

export type Attribution =
  | { ok: true; source: "CLIQUE" | "CADASTRO"; clickId: string | null; memberId: string; clickedAt: Date }
  | { ok: false; reason: "SEM_INDICACAO" | "AUTOINDICACAO" | "FORA_DA_JANELA" | "PARTICIPANTE_INATIVO" };

/**
 * Regra única de atribuição (transparente e sem duplicidade):
 * 1. Vale o ÚLTIMO clique em link de indicação feito neste navegador, se estiver dentro da janela.
 * 2. Sem clique válido no navegador, vale o link pelo qual a pessoa criou a conta, se o clique estiver dentro da janela.
 * 3. Nunca há autoindicação, e cada reserva gera no máximo uma comissão.
 */
export function decideAttribution(input: {
  guestUserId: string;
  now: Date;
  windowDays: number;
  lastClick: ClickCandidate | null;
  signupClick: ClickCandidate | null;
}): Attribution {
  const within = (c: ClickCandidate) => input.now.getTime() - c.clickedAt.getTime() <= input.windowDays * DAY && c.clickedAt <= input.now;
  let lastReason: Attribution & { ok: false } = { ok: false, reason: "SEM_INDICACAO" };
  const options: Array<[ClickCandidate | null, "CLIQUE" | "CADASTRO"]> = [
    [input.lastClick, "CLIQUE"],
    [input.signupClick, "CADASTRO"],
  ];
  for (const [c, source] of options) {
    if (!c) continue;
    if (c.memberUserId === input.guestUserId) {
      lastReason = { ok: false, reason: "AUTOINDICACAO" };
      continue;
    }
    if (!c.memberActive) {
      lastReason = { ok: false, reason: "PARTICIPANTE_INATIVO" };
      continue;
    }
    if (!within(c)) {
      lastReason = { ok: false, reason: "FORA_DA_JANELA" };
      continue;
    }
    return { ok: true, source, clickId: c.clickId, memberId: c.memberId, clickedAt: c.clickedAt };
  }
  return lastReason;
}

// ---------- Campanhas ----------

export type CampaignRule = {
  id: string;
  status: string;
  startsAt: Date;
  endsAt: Date;
  audience: string[]; // categorias ([] = todas)
  propertyIds: string[]; // ([] = todas)
  bonusType: "PERCENT" | "FIXED" | string;
  bonusValue: number;
  minEligibleAmount: number;
};

export function campaignApplies(c: CampaignRule, input: { at: Date; category: string; propertyId: string; baseCents: number }) {
  return (
    c.status === "ATIVA" &&
    c.startsAt <= input.at &&
    input.at <= c.endsAt &&
    (c.audience.length === 0 || c.audience.includes(input.category)) &&
    (c.propertyIds.length === 0 || c.propertyIds.includes(input.propertyId)) &&
    input.baseCents >= c.minEligibleAmount
  );
}

export function campaignBonusRaw(c: Pick<CampaignRule, "bonusType" | "bonusValue">, baseCents: number) {
  return c.bonusType === "FIXED" ? c.bonusValue : Math.round((baseCents * c.bonusValue) / 10_000);
}

/** Bônus final respeitando orçamento da campanha e limite por participante (0 = sem limite). */
export function cappedBonus(raw: number, caps: { budget: number; spent: number; perMemberCap: number; memberReceived: number }) {
  let value = raw;
  if (caps.budget > 0) value = Math.min(value, caps.budget - caps.spent);
  if (caps.perMemberCap > 0) value = Math.min(value, caps.perMemberCap - caps.memberReceived);
  return Math.max(0, value);
}

/** Escolhe a campanha mais vantajosa para o participante (uma campanha por reserva). */
export function bestCampaign<T extends CampaignRule>(campaigns: T[], input: { at: Date; category: string; propertyId: string; baseCents: number }) {
  return (
    campaigns
      .filter((c) => campaignApplies(c, input))
      .map((c) => ({ c, value: campaignBonusRaw(c, input.baseCents) }))
      .sort((a, b) => b.value - a.value)[0]?.c ?? null
  );
}

// ---------- Carteira ----------

export type LotBalance = { id: string; remaining: number; expiresAt?: Date; createdAt?: Date };
export type Allocation = { kind: "BONUS" | "CREDITO"; lotId: string; amount: number };

/**
 * Divide um valor entre os saldos: primeiro os Bônus Nature que vencem antes,
 * depois os Créditos Nature (mais antigos primeiro). Nunca passa do saldo.
 */
export function allocateWallet(requestCents: number, bonus: LotBalance[], credits: LotBalance[]) {
  let left = Math.max(0, Math.floor(requestCents));
  const allocations: Allocation[] = [];
  const sortedBonus = [...bonus].sort((a, b) => (a.expiresAt?.getTime() ?? 0) - (b.expiresAt?.getTime() ?? 0));
  const sortedCredits = [...credits].sort((a, b) => (a.createdAt?.getTime() ?? 0) - (b.createdAt?.getTime() ?? 0));
  for (const [kind, lots] of [
    ["BONUS", sortedBonus],
    ["CREDITO", sortedCredits],
  ] as const) {
    for (const lot of lots) {
      if (left <= 0) break;
      const take = Math.min(left, lot.remaining);
      if (take > 0) {
        allocations.push({ kind, lotId: lot.id, amount: take });
        left -= take;
      }
    }
  }
  const bonusTotal = allocations.filter((a) => a.kind === "BONUS").reduce((s, a) => s + a.amount, 0);
  const creditTotal = allocations.filter((a) => a.kind === "CREDITO").reduce((s, a) => s + a.amount, 0);
  return { allocations, bonusTotal, creditTotal, total: bonusTotal + creditTotal };
}

/** Quanto da carteira pode ser usado numa reserva (limite = total da reserva). */
export function maxWalletUse(totalPriceReais: number, availableCents: number) {
  return Math.max(0, Math.min(totalPriceReais * 100, availableCents));
}

/**
 * Validade de um bônus devolvido por cancelamento: se já venceu ou vence em menos de 30 dias,
 * ganha 30 dias a partir da devolução (para a pessoa conseguir usar). Nunca reduz a validade.
 */
export function restoredBonusExpiry(expiresAt: Date, now: Date, graceDays = 30) {
  const min = new Date(now.getTime() + graceDays * DAY);
  return expiresAt < min ? min : expiresAt;
}

export function daysUntil(date: Date, now: Date) {
  return Math.ceil((date.getTime() - now.getTime()) / DAY);
}

export function addDays(date: Date, days: number) {
  return new Date(date.getTime() + days * DAY);
}

/** "R$ 45,00" a partir de centavos. */
export function brlCents(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Código de indicação legível: 6 caracteres sem letras ambíguas. */
export function randomCode(len = 6, rand: () => number = Math.random) {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from({ length: len }, () => alphabet[Math.floor(rand() * alphabet.length)]).join("");
}
