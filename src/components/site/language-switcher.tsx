"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { setLocale } from "@/actions/locale";
import { useI18n } from "@/i18n/client";
import { fmt, LOCALES, type Locale } from "@/i18n/config";
import { cn } from "@/lib/format";

/**
 * PT | EN. Grava o cookie e atualiza a página no lugar (router.refresh):
 * os componentes não são remontados, então formulários continuam preenchidos.
 */
export function LanguageSwitcher({ className }: { className?: string }) {
  const { locale, t } = useI18n();
  const router = useRouter();
  const [pending, start] = useTransition();

  function choose(next: Locale) {
    if (next === locale || pending) return;
    start(async () => {
      await setLocale(next);
      router.refresh();
    });
  }

  return (
    <div
      role="group"
      aria-label={t.lang.label}
      className={cn("inline-flex items-center rounded-full border border-line p-0.5 text-xs font-semibold", pending && "opacity-60", className)}
    >
      {LOCALES.map((l) => (
        <button
          key={l}
          type="button"
          lang={l === "pt" ? "pt-BR" : "en"}
          onClick={() => choose(l)}
          aria-pressed={l === locale}
          aria-label={fmt(t.lang.switchTo, { lang: t.lang[l] })}
          title={t.lang[l]}
          className={cn(
            "min-w-9 rounded-full px-2.5 py-1.5 uppercase transition-colors",
            l === locale ? "bg-forest-700 text-white" : "text-ink/70 hover:bg-sand-100 hover:text-ink",
          )}
        >
          {l}
        </button>
      ))}
    </div>
  );
}
