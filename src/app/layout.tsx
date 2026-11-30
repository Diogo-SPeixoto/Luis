import type { Metadata } from "next";
import { Suspense } from "react";
import { Plus_Jakarta_Sans } from "next/font/google";
import "react-day-picker/style.css";
import "./globals.css";
import { BRAND } from "@/lib/brand";
import { getLocale } from "@/i18n/server";
import { I18nProvider } from "@/i18n/client";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-jakarta",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: `${BRAND.name} · ${BRAND.tagline}`,
    template: `%s · ${BRAND.name}`,
  },
  description:
    "Hospedagens com curadoria e experiências na natureza em São Gonçalo do Rio Preto (MG). Viagem, conexão e sustentabilidade para famílias que viajam de carro.",
};

/** Lê o idioma (cookie) e o disponibiliza para toda a árvore. */
async function WithLocale({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return <I18nProvider locale={locale}>{children}</I18nProvider>;
}

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR" className={`${jakarta.variable} h-full`}>
      <body className="min-h-full flex flex-col font-sans">
        <Suspense fallback={null}>
          <WithLocale>{children}</WithLocale>
        </Suspense>
      </body>
    </html>
  );
}
