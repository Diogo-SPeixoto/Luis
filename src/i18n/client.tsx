"use client";

import { createContext, useContext, useEffect } from "react";
import { DEFAULT_LOCALE, HTML_LANG, type Locale } from "./config";
import { dictionaries, type Dictionary } from "./dictionaries";

const I18nContext = createContext<{ locale: Locale; t: Dictionary }>({ locale: DEFAULT_LOCALE, t: dictionaries[DEFAULT_LOCALE] });

/**
 * Disponibiliza o idioma para os componentes do navegador.
 * Ao trocar de idioma a árvore NÃO é remontada: formulários mantêm o que já foi preenchido.
 */
export function I18nProvider({ locale, children }: { locale: Locale; children: React.ReactNode }) {
  useEffect(() => {
    document.documentElement.lang = HTML_LANG[locale];
  }, [locale]);
  return <I18nContext.Provider value={{ locale, t: dictionaries[locale] }}>{children}</I18nContext.Provider>;
}

export function useI18n() {
  return useContext(I18nContext);
}
