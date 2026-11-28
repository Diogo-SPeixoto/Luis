import { pt, type Dictionary } from "./pt";
import { en } from "./en";
import type { Locale } from "../config";

export type { Dictionary };
export const dictionaries: Record<Locale, Dictionary> = { pt, en };

/** Traduz um valor de conteúdo conhecido (comodidade, categoria…); sem tradução, devolve o original. */
export function tr(map: Record<string, string>, value: string) {
  return map[value] ?? value;
}
