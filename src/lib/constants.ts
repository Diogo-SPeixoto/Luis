export const ROLES = ["GUEST", "OWNER", "ADMIN"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  GUEST: "Hóspede",
  OWNER: "Proprietário",
  ADMIN: "Administração",
};

export const PROPERTY_STATUSES = ["RASCUNHO", "EM_CURADORIA", "PUBLICADO", "PAUSADO"] as const;
export type PropertyStatus = (typeof PROPERTY_STATUSES)[number];
export const PROPERTY_STATUS_LABEL: Record<PropertyStatus, string> = {
  RASCUNHO: "Rascunho",
  EM_CURADORIA: "Em curadoria",
  PUBLICADO: "Publicado",
  PAUSADO: "Pausado",
};

export const CONTENT_STATUSES = ["RASCUNHO", "PUBLICADO", "PAUSADO"] as const;
export type ContentStatus = (typeof CONTENT_STATUSES)[number];

export const CURATION_STEPS = [
  { key: "visita", label: "Visita presencial feita" },
  { key: "fotos", label: "Fotos produzidas" },
  { key: "video", label: "Vídeo produzido" },
  { key: "redes", label: "Publicado nas redes sociais" },
  { key: "sustentavel", label: "Práticas sustentáveis verificadas" },
] as const;
export type CurationKey = (typeof CURATION_STEPS)[number]["key"];
export type Curation = Partial<Record<CurationKey, boolean>>;

export const DIFFICULTIES = ["LEVE", "MODERADA", "DESAFIADORA"] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];
export const DIFFICULTY_LABEL: Record<Difficulty, string> = {
  LEVE: "Leve",
  MODERADA: "Moderada",
  DESAFIADORA: "Desafiadora",
};

export const BOOKING_STATUSES = ["PENDENTE", "CONFIRMADA", "RECUSADA", "CANCELADA"] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];
export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  PENDENTE: "Aguardando resposta",
  CONFIRMADA: "Confirmada",
  RECUSADA: "Recusada",
  CANCELADA: "Cancelada",
};

export const AMENITIES = [
  "Wi-Fi",
  "Cozinha completa",
  "Churrasqueira",
  "Fogão a lenha",
  "Lareira",
  "Piscina",
  "Estacionamento",
  "Varanda com rede",
  "Café da manhã",
  "Ar-condicionado",
  "Roupa de cama",
  "Espaço kids",
  "Acesso ao rio",
  "Fogueira",
] as const;

export const SUSTAINABILITY_PRACTICES = [
  "Energia solar",
  "Captação de água da chuva",
  "Compostagem",
  "Coleta seletiva",
  "Produtos de limpeza biodegradáveis",
  "Horta orgânica",
  "Fornecedores e mão de obra locais",
  "Construção com materiais da região",
  "Tratamento de esgoto ecológico",
] as const;

// ---------- Categorias editáveis ----------
export const CATEGORY_KINDS = ["HOSPEDAGEM", "EXPERIENCIA"] as const;
export type CategoryKind = (typeof CATEGORY_KINDS)[number];

// ---------- Quartos ----------
export const BED_TYPES = [
  { key: "casal", label: "Cama de casal", one: "cama de casal", many: "camas de casal", people: 2 },
  { key: "solteiro", label: "Cama de solteiro", one: "cama de solteiro", many: "camas de solteiro", people: 1 },
  { key: "beliche", label: "Beliche", one: "beliche", many: "beliches", people: 2 },
  { key: "sofaCama", label: "Sofá-cama", one: "sofá-cama", many: "sofás-cama", people: 2 },
] as const;
export type BedKey = (typeof BED_TYPES)[number]["key"];
export type Room = { name: string; suite: boolean; beds: Partial<Record<BedKey, number>> };

// ---------- Clube ----------
export const SUBSCRIPTION_STATUS_LABEL: Record<string, string> = {
  ATIVA: "Ativa",
  CANCELADA: "Cancelada",
  ENCERRADA: "Encerrada",
};
