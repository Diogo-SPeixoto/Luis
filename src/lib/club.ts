// Regras do Clube Natura e cálculo de preço da reserva.
// Funções puras: rodam no navegador (prévia do card de reserva) e no servidor (valor oficial).

export type PlanRules = {
  name: string;
  creditsPerYear: number;
  nightsPerCredit: number;
  maxGuests: number;
  maxNightlyPrice: number;
  weekendsIncluded: boolean;
  lodgingDiscount: number;
  experienceDiscount: number;
  ownerPayoutRate: number;
};

/** Janela de um crédito: vale para chegadas em [from, to). Datas "AAAA-MM-DD". */
export type CreditWindow = { id: string; month: number; from: string; to: string };

export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
const weekday = (iso: string) => new Date(`${iso}T00:00:00Z`).getUTCDay();
const addDaysIso = (iso: string, n: number) => isoDay(new Date(new Date(`${iso}T00:00:00Z`).getTime() + n * 86_400_000));

export function addMonthsUTC(d: Date, n: number) {
  const r = new Date(d);
  const day = r.getUTCDate();
  r.setUTCDate(1);
  r.setUTCMonth(r.getUTCMonth() + n);
  const last = new Date(Date.UTC(r.getUTCFullYear(), r.getUTCMonth() + 1, 0)).getUTCDate();
  r.setUTCDate(Math.min(day, last));
  return r;
}

/** Gera as janelas dos créditos de um ciclo a partir da data de início. */
export function creditSchedule(start: Date, credits: number, validityMonths: number) {
  return Array.from({ length: credits }, (_, i) => ({
    month: i + 1,
    availableFrom: addMonthsUTC(start, i),
    expiresAt: addMonthsUTC(start, i + Math.max(1, validityMonths)),
  }));
}

export function planCoversProperty(plan: Pick<PlanRules, "maxNightlyPrice">, pricePerNight: number) {
  return plan.maxNightlyPrice === 0 || pricePerNight <= plan.maxNightlyPrice;
}

export type IneligibleCode = "NO_ESCAPES" | "PRICE" | "GUESTS" | "DATES" | "WEEKDAY" | "PASSPORT" | "NO_CREDIT";
export type Eligibility =
  | { ok: true; credit: CreditWindow; coveredNights: number }
  | { ok: false; reason: string; code: IneligibleCode; vars?: Record<string, string | number> };

export function creditEligibility(input: {
  plan: PlanRules;
  property: { id: string; pricePerNight: number };
  checkIn: string;
  nights: number;
  guests: number;
  credits: CreditWindow[]; // créditos ainda livres
  visitedPropertyIds: string[]; // casas onde já usou crédito neste ciclo
  eligiblePropertyIds: string[]; // casas publicadas que o plano cobre
}): Eligibility {
  const { plan, property, checkIn, nights, guests } = input;
  if (plan.creditsPerYear === 0) return { ok: false, code: "NO_ESCAPES", reason: "Seu plano dá descontos, mas não inclui escapadas." };
  if (!planCoversProperty(plan, property.pricePerNight)) {
    return { ok: false, code: "PRICE", vars: { plan: plan.name, max: plan.maxNightlyPrice }, reason: `O plano ${plan.name} cobre casas com diária até R$ ${plan.maxNightlyPrice}.` };
  }
  if (guests > plan.maxGuests) return { ok: false, code: "GUESTS", vars: { plan: plan.name, n: plan.maxGuests }, reason: `O plano ${plan.name} cobre até ${plan.maxGuests} pessoas por escapada.` };
  if (nights < 1) return { ok: false, code: "DATES", reason: "Escolha as datas." };

  const covered = Math.min(nights, plan.nightsPerCredit);
  if (!plan.weekendsIncluded) {
    for (let i = 0; i < covered; i++) {
      const wd = weekday(addDaysIso(checkIn, i));
      if (wd === 5 || wd === 6) {
        return { ok: false, code: "WEEKDAY", reason: "Seu plano cobre noites de domingo a quinta. Escolha uma chegada entre domingo e quarta." };
      }
    }
  }

  const unvisited = input.eligiblePropertyIds.filter((id) => !input.visitedPropertyIds.includes(id));
  if (input.visitedPropertyIds.includes(property.id) && unvisited.length > 0) {
    return {
      ok: false,
      code: "PASSPORT",
      vars: { n: unvisited.length },
      reason: `Você já carimbou esta casa no seu passaporte. Ainda faltam ${unvisited.length} casas para conhecer antes de repetir.`,
    };
  }

  const credit = [...input.credits].sort((a, b) => a.to.localeCompare(b.to)).find((c) => c.from <= checkIn && checkIn < c.to);
  if (!credit) {
    return { ok: false, code: "NO_CREDIT", reason: "Nenhum crédito livre para essa data. Cada crédito vale para chegadas dentro do seu mês." };
  }
  return { ok: true, credit, coveredNights: covered };
}

export type QuoteInput = {
  pricePerNight: number;
  cleaningFee: number;
  nights: number;
  guests: number;
  experiences: { price: number }[]; // preço por pessoa
  kits: { price: number }[];
  member?: { lodgingDiscount: number; experienceDiscount: number; ownerPayoutRate: number } | null;
  clubNights?: number; // noites cobertas pelo crédito
};

export type Quote = {
  nights: number;
  clubNights: number;
  paidNights: number;
  lodging: number; // noites pagas, antes do desconto
  lodgingDiscount: number;
  cleaning: number;
  experiences: number;
  kits: number;
  extrasDiscount: number;
  clubValue: number; // valor de balcão coberto pelo crédito
  total: number;
  ownerPayout: number; // repasse ao anfitrião pelas noites do clube
};

export function computeQuote(q: QuoteInput): Quote {
  const clubNights = Math.min(q.clubNights ?? 0, q.nights);
  const paidNights = q.nights - clubNights;
  const lodging = paidNights * q.pricePerNight;
  const lodgingDiscount = q.member ? Math.round((lodging * q.member.lodgingDiscount) / 100) : 0;
  const cleaning = clubNights > 0 ? 0 : q.cleaningFee; // a limpeza vem incluída na escapada
  const experiences = q.experiences.reduce((s, e) => s + e.price * q.guests, 0);
  const kits = q.kits.reduce((s, k) => s + k.price, 0);
  const extrasDiscount = q.member ? Math.round(((experiences + kits) * q.member.experienceDiscount) / 100) : 0;
  const clubValue = clubNights > 0 ? clubNights * q.pricePerNight + q.cleaningFee : 0;
  const ownerPayout =
    clubNights > 0 && q.member ? Math.round((clubNights * q.pricePerNight * q.member.ownerPayoutRate) / 100) + q.cleaningFee : 0;
  return {
    nights: q.nights,
    clubNights,
    paidNights,
    lodging,
    lodgingDiscount,
    cleaning,
    experiences,
    kits,
    extrasDiscount,
    clubValue,
    total: q.nights > 0 ? lodging - lodgingDiscount + cleaning + experiences + kits - extrasDiscount : 0,
    ownerPayout,
  };
}

export type CreditState = "USADO" | "AGUARDANDO" | "DISPONIVEL" | "EXPIRADO" | "FUTURO";

export function creditState(c: { availableFrom: Date; expiresAt: Date; booking?: { status: string } | null }, now = new Date()): CreditState {
  if (c.booking && c.booking.status === "CONFIRMADA") return "USADO";
  if (c.booking && c.booking.status === "PENDENTE") return "AGUARDANDO";
  if (now >= c.expiresAt) return "EXPIRADO";
  if (now < c.availableFrom) return "FUTURO";
  return "DISPONIVEL";
}

export const CREDIT_STATE_LABEL: Record<CreditState, string> = {
  USADO: "Viagem feita",
  AGUARDANDO: "Reservado",
  DISPONIVEL: "Disponível",
  EXPIRADO: "Não usado",
  FUTURO: "Em breve",
};
