import Link from "next/link";
import { Car, HeartHandshake, Leaf } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { Container } from "@/components/ui";
import { Logo } from "./logo";

const ICONS = { viagem: Car, conexao: HeartHandshake, sustentabilidade: Leaf } as const;

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-line bg-sand-50">
      <Container className="py-14">
        <div className="grid gap-10 md:grid-cols-[1.2fr_2fr]">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-sm text-sm leading-relaxed text-muted">
              Hospedagens escolhidas a dedo e experiências na natureza para famílias que viajam de carro. Começamos por São Gonçalo do Rio Preto, MG.
            </p>
          </div>
          <div className="grid gap-8 sm:grid-cols-3">
            {BRAND.pillars.map((p) => {
              const Icon = ICONS[p.key];
              return (
                <div key={p.key}>
                  <Icon className="mb-3 h-5 w-5 text-forest-600" strokeWidth={1.6} />
                  <p className="font-semibold">{p.title}</p>
                  <p className="mt-1 text-sm leading-relaxed text-muted">{p.text}</p>
                </div>
              );
            })}
          </div>
        </div>
        <div className="mt-12 flex flex-col gap-3 border-t border-line pt-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
          <p>© {BRAND.name} · Demo</p>
          <div className="flex gap-5">
            <Link href="/hospedagens" className="hover:text-ink">Hospedagens</Link>
            <Link href="/experiencias" className="hover:text-ink">Experiências</Link>
            <Link href="/entrar" className="hover:text-ink">Área do proprietário</Link>
          </div>
        </div>
      </Container>
    </footer>
  );
}
