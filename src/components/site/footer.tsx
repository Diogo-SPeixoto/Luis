import Link from "next/link";
import { Car, HeartHandshake, Leaf } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { Container } from "@/components/ui";
import { Logo } from "./logo";
import { getI18n } from "@/i18n/server";

const ICONS = { viagem: Car, conexao: HeartHandshake, sustentabilidade: Leaf } as const;

export async function SiteFooter() {
  const { t } = await getI18n();
  return (
    <footer className="mt-24 border-t border-line bg-sand-50">
      <Container className="py-14">
        <div className="grid gap-10 md:grid-cols-[1.2fr_2fr]">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              {t.footer.about}
            </p>
          </div>
          <div className="grid gap-8 sm:grid-cols-3">
            {BRAND.pillars.map((p) => {
              const Icon = ICONS[p.key];
              return (
                <div key={p.key}>
                  <Icon className="mb-3 h-5 w-5 text-forest-600" strokeWidth={1.6} />
                  <p className="font-semibold">{t.pillars[p.key].title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{t.pillars[p.key].text}</p>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {BRAND.name} · {t.footer.demo}</p>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Link href="/hospedagens" className="hover:text-ink">{t.nav.properties}</Link>
            <Link href="/experiencias" className="hover:text-ink">{t.nav.experiences}</Link>
            <Link href="/comunidade" className="hover:text-ink">{t.footer.community}</Link>
            <Link href="/entrar" className="hover:text-ink">{t.footer.ownerArea}</Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
