import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { CalendarHeart, Car, Check, Sparkles, Stamp, Tent } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getActiveSubscription, getClubPlans, getPublishedProperties } from "@/lib/queries";
import { planCoversProperty } from "@/lib/club";
import { brl, cn, parseJsonArray, plural } from "@/lib/format";
import { subscribe } from "@/actions/club";
import { ButtonLink, Container, Skeleton } from "@/components/ui";
import { ActionButton } from "@/components/action-button";

export const metadata: Metadata = {
  title: "Clube Natura",
  description: "Assinatura de viagens: uma escapada por mês numa casa diferente em São Gonçalo do Rio Preto.",
};

const HERO = "https://images.unsplash.com/photo-1542718610-a1d656d1884c?auto=format&fit=crop&w=2400&q=80";

export default function ClubPage() {
  return (
    <>
      <section className="pt-4 sm:pt-6">
        <Container>
          <div className="relative overflow-hidden rounded-[28px]">
            <Image src={HERO} alt="Chalé ao pôr do sol na serra" fill priority sizes="100vw" className="object-cover" />
            <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-transparent" />
            <div className="relative max-w-2xl px-6 py-20 text-white sm:px-12 sm:py-28">
              <p className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur">
                <Sparkles className="h-4 w-4" /> Clube Natura
              </p>
              <h1 className="mt-4 text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">Uma casa diferente a cada mês</h1>
              <p className="mt-4 text-lg text-white/90">
                12 escapadas por ano em São Gonçalo do Rio Preto, com limpeza inclusa, descontos em experiências e um passaporte para colecionar
                lugares (e memórias) com a família.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <ButtonLink href="#planos" variant="accent" size="lg">
                  Ver planos
                </ButtonLink>
                <ButtonLink href="#como-funciona" size="lg" className="bg-white/15 text-white backdrop-blur hover:bg-white/25">
                  Como funciona
                </ButtonLink>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <section id="como-funciona" className="mt-20 scroll-mt-24">
        <Container>
          <h2 className="text-3xl font-bold tracking-tight">Como funciona</h2>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { icon: CalendarHeart, title: "Todo mês, um crédito", text: "Cada mês do plano libera uma escapada de 2 noites, com a limpeza já paga." },
              { icon: Tent, title: "Escolha a casa", text: "Use o crédito em qualquer casa do seu plano, direto no pedido de reserva." },
              { icon: Car, title: "Pegue a estrada", text: "Mostramos a distância e o tempo de viagem saindo da sua cidade, com dicas de parada." },
              { icon: Stamp, title: "Carimbe o passaporte", text: "Uma casa nova a cada viagem. Repete só depois de conhecer todas." },
            ].map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="rounded-2xl border border-line p-6">
                <div className="flex items-center justify-between">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-50">
                    <Icon className="h-5 w-5 text-forest-700" strokeWidth={1.8} />
                  </span>
                  <span className="text-3xl font-bold text-forest-100">{i + 1}</span>
                </div>
                <h3 className="mt-4 font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <section id="planos" className="mt-20 scroll-mt-24 bg-sand-50 py-16 sm:py-20">
        <Container>
          <div className="max-w-2xl">
            <h2 className="text-3xl font-bold tracking-tight sm:text-4xl">Escolha o seu plano</h2>
            <p className="mt-3 text-muted sm:text-lg">Plano anual com pagamento mensal. O preço é por casa, não por pessoa: a família inteira cabe.</p>
          </div>
          <Suspense fallback={<Skeleton className="mt-10 h-[560px]" />}>
            <Plans />
          </Suspense>
        </Container>
      </section>

      <section className="mt-20">
        <Container>
          <Suspense fallback={<Skeleton className="h-72" />}>
            <Passport />
          </Suspense>
        </Container>
      </section>

      <section className="mt-20">
        <Container className="max-w-3xl">
          <h2 className="text-3xl font-bold tracking-tight">Perguntas frequentes</h2>
          <div className="mt-6 divide-y divide-line border-y border-line">
            {FAQ.map(([q, a]) => (
              <details key={q} className="group py-5">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold">
                  {q}
                  <span className="text-xl text-muted transition-transform group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 leading-relaxed text-ink/80">{a}</p>
              </details>
            ))}
          </div>
        </Container>
      </section>
    </>
  );
}

const FAQ: [string, string][] = [
  [
    "E se eu não conseguir viajar em algum mês?",
    "No plano Escapadas, o crédito vale só para chegadas dentro do mês dele. No Família Natura ele espera até o fim do mês seguinte, então dá para fazer duas viagens no mês seguinte. Créditos não usados não viram dinheiro de volta.",
  ],
  [
    "Posso levar mais pessoas do que o plano cobre?",
    "O Escapadas cobre até 4 pessoas e o Família Natura até 8. Para grupos maiores, use o desconto de membro numa reserva normal.",
  ],
  [
    "Posso ficar mais de 2 noites?",
    "Pode. As noites extras entram no mesmo pedido com o desconto de membro do seu plano.",
  ],
  [
    "Por que uma casa diferente a cada viagem?",
    "É a graça do clube: conhecer lugares e anfitriões novos. Quando você já tiver conhecido todas as casas do seu plano, pode repetir a favorita.",
  ],
  [
    "Como funciona o cancelamento?",
    "O plano é anual, cobrado mês a mês. Você pode cancelar quando quiser e usa o clube até o fim do mês já pago. Antes de completar 12 meses, há multa de 20% das mensalidades restantes.",
  ],
  [
    "As experiências estão incluídas?",
    "Não, mas membros têm desconto em todas as experiências e kits (15% no Escapadas, 20% no Família Natura).",
  ],
];

async function Plans() {
  const [plans, user, properties] = await Promise.all([getClubPlans(), getCurrentUser(), getPublishedProperties()]);
  const subscription = await getActiveSubscription(user?.id);

  return (
    <div className="mt-10 grid gap-6 lg:grid-cols-3">
      {plans.map((plan) => {
        const perks = parseJsonArray(plan.perks);
        const covered = properties.filter((p) => planCoversProperty(plan, p.pricePerNight));
        // Quanto custariam as mesmas escapadas no preço normal (média das casas do plano)
        const avgTrip = covered.length
          ? covered.reduce((s, p) => s + p.pricePerNight * plan.nightsPerCredit + p.cleaningFee, 0) / covered.length
          : 0;
        const yearValue = Math.round(avgTrip * plan.creditsPerYear);
        const yearPrice = plan.monthlyPrice * 12;
        const isCurrent = subscription?.planId === plan.id;
        return (
          <div
            key={plan.id}
            className={cn(
              "relative flex flex-col rounded-3xl bg-white p-7",
              plan.highlighted ? "shadow-xl ring-2 ring-forest-600" : "ring-1 ring-line",
            )}
          >
            {plan.highlighted && (
              <span className="absolute -top-3 left-7 rounded-full bg-forest-700 px-3 py-1 text-xs font-semibold text-white">Mais escolhido</span>
            )}
            <h3 className="text-xl font-semibold">{plan.name}</h3>
            <p className="mt-1 min-h-10 text-sm text-muted">{plan.tagline}</p>
            <p className="mt-5">
              <span className="text-4xl font-bold tracking-tight">{brl(plan.monthlyPrice)}</span>
              <span className="text-muted">/mês</span>
            </p>
            <p className="mt-1 text-xs text-muted">plano de {plan.commitmentMonths} meses</p>
            {plan.creditsPerYear > 0 && yearValue > yearPrice && (
              <p className="mt-4 rounded-xl bg-forest-50 px-3 py-2 text-sm text-forest-800">
                {plural(plan.creditsPerYear, "escapada", "escapadas")} valeriam cerca de <strong>{brl(yearValue)}</strong> no preço normal.
                Você economiza ~{Math.round((1 - yearPrice / yearValue) * 100)}%.
              </p>
            )}
            <ul className="mt-6 flex-1 space-y-3 text-sm">
              {perks.map((p) => (
                <li key={p} className="flex gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> {p}
                </li>
              ))}
              {plan.creditsPerYear > 0 && (
                <li className="flex gap-2.5 text-muted">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> {plural(covered.length, "casa", "casas")} no plano hoje
                </li>
              )}
            </ul>
            <div className="mt-7">
              {isCurrent ? (
                <ButtonLink href="/minha-assinatura" variant="outline" className="w-full">
                  Seu plano atual
                </ButtonLink>
              ) : subscription ? (
                <p className="text-center text-sm text-muted">Você já é membro do {subscription.plan.name}.</p>
              ) : (
                <ActionButton action={subscribe.bind(null, plan.id)} variant={plan.highlighted ? "accent" : "primary"} size="lg" className="w-full">
                  Assinar {plan.name}
                </ActionButton>
              )}
            </div>
          </div>
        );
      })}
      <p className="text-sm text-muted lg:col-span-3">Demonstração: a assinatura é ativada na hora, sem cobrança.</p>
    </div>
  );
}

async function Passport() {
  const properties = await getPublishedProperties();
  return (
    <>
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">Passaporte Rio Preto</p>
          <h2 className="mt-1 text-3xl font-bold tracking-tight">As casas do clube</h2>
          <p className="mt-2 max-w-2xl text-muted">Todas visitadas pela nossa curadoria. Novas casas e novas cidades entram no clube sem mudar o seu preço.</p>
        </div>
        <Link href="/hospedagens" className="text-sm font-semibold underline">
          Ver todas
        </Link>
      </div>
      <div className="scrollbar-none -mx-4 mt-6 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:px-0 lg:grid-cols-6">
        {properties.map((p) => (
          <Link key={p.id} href={`/hospedagens/${p.slug}`} className="group w-40 shrink-0 sm:w-auto">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-sand-100">
              {p.images[0] && <Image src={p.images[0].url} alt={p.title} fill sizes="200px" className="object-cover transition-transform group-hover:scale-105" />}
            </div>
            <p className="mt-2 text-sm font-semibold leading-snug">{p.title}</p>
            <p className="text-xs text-muted">
              {p.type.name} · {brl(p.pricePerNight)}/noite
            </p>
          </Link>
        ))}
      </div>
    </>
  );
}
