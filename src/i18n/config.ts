// Internacionalização: português (padrão) e inglês.
// O idioma fica no cookie ne_lang; as URLs são as mesmas nos dois idiomas.

export const LOCALES = ["pt", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "pt";
export const LOCALE_COOKIE = "ne_lang";

export const isLocale = (v: unknown): v is Locale => typeof v === "string" && (LOCALES as readonly string[]).includes(v);

/** Locale do Intl (datas e números). */
export const INTL: Record<Locale, string> = { pt: "pt-BR", en: "en-US" };
export const HTML_LANG: Record<Locale, string> = { pt: "pt-BR", en: "en" };

/** Troca {chave} pelos valores: fmt("Olá, {name}", { name: "Ana" }). */
export function fmt(template: string, vars: Record<string, string | number> = {}) {
  return template.replace(/\{(\w+)\}/g, (_, k: string) => (k in vars ? String(vars[k]) : `{${k}}`));
}

/** Plural simples: pl(2, "{n} noite", "{n} noites") → "2 noites". */
export function pl(n: number, one: string, other: string) {
  return fmt(n === 1 ? one : other, { n });
}
