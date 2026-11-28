import { INTL, type Locale } from "./config";

// Datas no idioma escolhido. Datas do banco são meia-noite UTC (sem fuso).

const cache = new Map<string, Intl.DateTimeFormat>();
function df(locale: Locale, opts: Intl.DateTimeFormatOptions) {
  const key = locale + JSON.stringify(opts);
  let f = cache.get(key);
  if (!f) cache.set(key, (f = new Intl.DateTimeFormat(INTL[locale], opts)));
  return f;
}

export const shortDateL = (d: Date | string, locale: Locale) =>
  df(locale, { day: "2-digit", month: "short", timeZone: "UTC" }).format(new Date(d)).replace(".", "");

export const fullDateL = (d: Date | string, locale: Locale) =>
  df(locale, { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(d)).replace(".", "");

export const dateRangeL = (a: Date | string, b: Date | string, locale: Locale) => `${shortDateL(a, locale)} – ${fullDateL(b, locale)}`;

/** Datas locais do calendário (sem UTC). */
export const shortLocalL = (d: Date | undefined, locale: Locale) =>
  d ? df(locale, { day: "numeric", month: "short" }).format(d).replace(".", "") : "";

/** 1,5 / 1.5 */
export const decimalL = (n: number, locale: Locale) => n.toLocaleString(INTL[locale], { maximumFractionDigits: 2 });

/** Valor em centavos no idioma: "R$ 45,00" / "R$45.00". */
export const moneyL = (cents: number, locale: Locale) =>
  (cents / 100).toLocaleString(INTL[locale], { style: "currency", currency: "BRL" });

/** Valor em reais inteiros (como o restante da plataforma). */
export const brlL = (reais: number, locale: Locale) =>
  reais.toLocaleString(INTL[locale], { style: "currency", currency: "BRL", maximumFractionDigits: 0 });
