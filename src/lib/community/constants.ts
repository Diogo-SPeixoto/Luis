// Nature Explore Comunidade — valores válidos dos campos de status.
// Seguro para o navegador (sem acesso ao banco).

export const MEMBER_CATEGORIES = ["EXPLORADOR", "EMBAIXADOR", "CRIADOR"] as const;
export type MemberCategory = (typeof MEMBER_CATEGORIES)[number];

export const MEMBER_STATUSES = ["ATIVO", "SUSPENSO", "SAIU"] as const;
export type MemberStatus = (typeof MEMBER_STATUSES)[number];

export const CREATOR_STATUSES = ["PENDENTE", "APROVADO", "RECUSADO", "SUSPENSO"] as const;
export type CreatorStatus = (typeof CREATOR_STATUSES)[number];

export const COMMISSION_STATUSES = ["PENDENTE", "DISPONIVEL", "SOLICITADO", "PAGO", "CONTESTADO", "CANCELADA", "CONVERTIDA"] as const;
export type CommissionStatus = (typeof COMMISSION_STATUSES)[number];

export const PAYOUT_STATUSES = ["SOLICITADO", "PAGO", "RECUSADO"] as const;
export type PayoutStatus = (typeof PAYOUT_STATUSES)[number];

export const BONUS_STATUSES = ["ATIVO", "ESGOTADO", "EXPIRADO"] as const;

export const CAMPAIGN_STATUSES = ["ATIVA", "PAUSADA", "ENCERRADA"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const PIX_KEY_TYPES = ["CPF", "EMAIL", "TELEFONE", "ALEATORIA"] as const;
export type PixKeyType = (typeof PIX_KEY_TYPES)[number];

export const PARTNERSHIP_KINDS = ["CONVITE", "PERMUTA", "PRODUCAO"] as const;
export type PartnershipKind = (typeof PARTNERSHIP_KINDS)[number];
export const PARTNERSHIP_STATUSES = ["PROPOSTA", "ACEITA", "CONCLUIDA", "CANCELADA"] as const;

export const WALLET_BUCKETS = ["COMISSAO", "CREDITO", "BONUS"] as const;
export type WalletBucket = (typeof WALLET_BUCKETS)[number];

export const PAYMENT_STATUSES = ["PENDENTE", "VALIDADO"] as const;

/** Cookies do rastreamento de indicação. */
export const REF_COOKIE = "ne_ref"; // id do último clique válido
export const VISITOR_COOKIE = "ne_vid"; // id anônimo do navegador

/** Versão vigente do regulamento (mude ao publicar um novo texto). */
export const TERMS_VERSION = "2026-11-rascunho";

// ---------- Rótulos usados na administração (sempre em português) ----------

export const CATEGORY_LABEL: Record<MemberCategory, string> = {
  EXPLORADOR: "Explorador",
  EMBAIXADOR: "Embaixador",
  CRIADOR: "Criador Parceiro",
};

export const MEMBER_STATUS_LABEL: Record<MemberStatus, string> = {
  ATIVO: "Ativo",
  SUSPENSO: "Suspenso",
  SAIU: "Saiu do programa",
};

export const CREATOR_STATUS_LABEL: Record<CreatorStatus, string> = {
  PENDENTE: "Candidatura em análise",
  APROVADO: "Aprovado",
  RECUSADO: "Não aprovado",
  SUSPENSO: "Suspenso",
};

export const COMMISSION_STATUS_LABEL: Record<CommissionStatus, string> = {
  PENDENTE: "Pendente",
  DISPONIVEL: "Disponível",
  SOLICITADO: "Pix solicitado",
  PAGO: "Pago",
  CONTESTADO: "Contestado",
  CANCELADA: "Cancelada",
  CONVERTIDA: "Convertida em Créditos",
};

export const PAYOUT_STATUS_LABEL: Record<PayoutStatus, string> = {
  SOLICITADO: "Solicitado",
  PAGO: "Pago",
  RECUSADO: "Recusado",
};

export const CAMPAIGN_STATUS_LABEL: Record<CampaignStatus, string> = {
  ATIVA: "Ativa",
  PAUSADA: "Pausada",
  ENCERRADA: "Encerrada",
};

export const PARTNERSHIP_KIND_LABEL: Record<PartnershipKind, string> = {
  CONVITE: "Convite para conhecer",
  PERMUTA: "Hospedagem por permuta",
  PRODUCAO: "Produção audiovisual remunerada",
};

export const PIX_KEY_TYPE_LABEL: Record<PixKeyType, string> = {
  CPF: "CPF",
  EMAIL: "E-mail",
  TELEFONE: "Telefone",
  ALEATORIA: "Chave aleatória",
};

export const WALLET_TX_LABEL: Record<string, string> = {
  GERADA: "Comissão gerada (pendente)",
  LIBERADA: "Comissão liberada",
  AJUSTE: "Ajuste por reembolso",
  CANCELADA: "Comissão cancelada",
  SOLICITADA: "Pix solicitado",
  PAGA: "Pix pago",
  RECUSADA: "Pix recusado (valor devolvido)",
  CONVERSAO: "Conversão em Créditos Nature",
  CONCESSAO: "Bônus de campanha",
  USO: "Usado em reserva",
  ESTORNO: "Devolvido por cancelamento/reembolso",
  EXPIRACAO: "Bônus vencido",
  CONTESTADA: "Comissão contestada",
};
