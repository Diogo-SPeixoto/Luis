import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { Check, PartyPopper, Stamp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getActiveSubscription, getPublishedProperties } from "@/lib/queries";
import { CREDIT_STATE_LABEL, creditState, planCoversProperty, type CreditState } from "@/lib/club";
import { brl, cn, fullDate, parseJsonArray, plural, shortDate } from "@/lib/format";
import { cancelSubscription } from "@/actions/club";
import { ButtonLink, Container, EmptyState, Skeleton } from "@/components/ui";
import { ActionButton } from "@/components/action-button";

export const metadata: Metadata = { title: "Minha assinatura" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function MySubscriptionPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Container className="pt-10">
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Content searchParams={searchParams} />
      </Suspense>
    </Container>
  );
}

const STATE_STYLE: Record<CreditState, string> = {
  USADO: "bg-forest-700 text-white",
  AGUARDANDO: "bg-forest-50 text-forest-800 ring-1 ring-forest-200",
  DISPONIVEL: "bg-clay-50 text-clay-700 ring-1 ring-clay-200",
  EXPIRADO: "bg-sand-100 text-muted",
  FUTURO: "bg-white text-muted ring-1 ring-line",
};

async function Content({ searchParams }: { searchParams: SearchParams }) {
  const user = await requireUser(undefined, "/minha-assinatura");
  const [sp, sub, properties] = await Promise.all([searchParams, getActiveSubscription(user.id), getPublishedProperties()]);

  if (!sub) {
    return (
      <EmptyState
        title="Você ainda não faz parte do Clube Natura"
        text="Uma escapada por mês numa casa diferente do Rio Preto, com limpeza inclusa e descontos em experiências."
        action={<ButtonLink href="/clube">Conhecer o clube</ButtonLink>}
      />
    );
  }

  const now = new Date();
  const plan = sub.plan;
  const credits = sub.credits.map((c) => ({ ...c, state: creditState(c, now) }));
  const available = credits.filter((c) => c.state === "DISPONIVEL");
  const visited = new Set(credits.filter((c) => c.state === "USADO" || c.state === "AGUARDANDO").map((c) => c.booking!.propertyId));
  const covered = properties.filter((p) => planCoversProperty(plan, p.pricePerNight));
  const perks = parseJsonArray(plan.perks);

  return (
    <div className="space-y-12">
      {sp.bemvindo && (
        <div className="flex items-start gap-4 rounded-2xl bg-forest-50 p-5 ring-1 ring-forest-100">
          <PartyPopper className="h-7 w-7 shrink-0 text-forest-700" />
          <div>
            <p className="font-semibold text-forest-900">Bem-vindos ao Clube Natura!</p>
            <p className="text-sm text-forest-900/80">Seu primeiro crédito já está liberado. Escolha a casa e peça a sua escapada.</p>
          </div>
        </div>
      )}

      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">Clube Natura</p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight sm:text-4xl">Plano {plan.name}</h1>
          <p className="mt-2 text-muted">
            {brl(sub.monthlyPrice)}/mês · membro desde {fullDate(sub.startedAt)} ·{" "}
            {sub.canceledAt ? (
              <span className="font-medium text-red-700">cancelado, acesso até {fullDate(sub.endsAt)}</span>
            ) : (
              <>ciclo até {fullDate(sub.endsAt)}</>
            )}
          </p>
        </div>
        {plan.creditsPerYear > 0 && (
          <div className="flex flex-wrap items-center gap-3">
            <p className="text-sm">
              <span className="text-2xl font-semibold">{available.length}</span>{" "}
              <span className="text-muted">{available.length === 1 ? "escapada disponível agora" : "escapadas disponíveis agora"}</span>
            </p>
            <ButtonLink href="/hospedagens?clube=1" variant="accent" size="lg">
              Escolher a casa
            </ButtonLink>
          </div>
        )}
      </div>

      {plan.creditsPerYear > 0 && (
        <section>
          <h2 className="text-xl font-semibold">Suas escapadas</h2>
          <p className="mt-1 text-sm text-muted">
            Cada crédito vale para chegadas dentro da janela dele ({plan.creditValidityMonths > 1 ? "o mês dele e o seguinte" : "só o mês dele"}),{" "}
            {plural(plan.nightsPerCredit, "noite", "noites")}, até {plan.maxGuests} pessoas
            {plan.weekendsIncluded ? ", qualquer dia da semana" : ", chegando de domingo a quarta"}.
          </p>
          <ol className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6">
            {credits.map((c) => (
              <li key={c.id} className={cn("flex flex-col rounded-2xl p-4", STATE_STYLE[c.state])}>
                <span className="text-xs font-semibold uppercase tracking-wide opacity-80">Mês {c.month}</span>
                <span className="mt-1 text-sm font-medium">
                  {shortDate(c.availableFrom)} – {shortDate(new Date(c.expiresAt.getTime() - 86_400_000))}
                </span>
                <span className="mt-3 text-xs font-semibold">{CREDIT_STATE_LABEL[c.state]}</span>
                {c.booking && (
                  <Link href={`/hospedagens/${c.booking.property.slug}`} className="mt-1 line-clamp-2 text-xs underline">
                    {c.booking.property.title} · {shortDate(c.booking.checkIn)}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      {plan.creditsPerYear > 0 && (
        <section>
          <div className="flex items-center gap-2">
            <Stamp className="h-5 w-5 text-clay-600" />
            <h2 className="text-xl font-semibold">Passaporte Rio Preto</h2>
          </div>
          <p className="mt-1 text-sm text-muted">
            {visited.size} de {covered.length} casas carimbadas.{" "}
            {visited.size < covered.length ? "Cada escapada é numa casa nova até completar o passaporte." : "Passaporte completo! Agora pode repetir a favorita."}
          </p>
          <div className="mt-5 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
            {covered.map((p) => {
              const stamped = visited.has(p.id);
              return (
                <Link key={p.id} href={`/hospedagens/${p.slug}`} className="group">
                  <div className="relative aspect-square overflow-hidden rounded-2xl bg-sand-100">
                    {p.images[0] && (
                      <Image
                        src={p.images[0].url}
                        alt={p.title}
                        fill
                        sizes="200px"
                        className={cn("object-cover transition", stamped ? "" : "opacity-60 grayscale group-hover:opacity-100 group-hover:grayscale-0")}
                      />
                    )}
                    {stamped && (
                      <span className="absolute inset-0 flex items-center justify-center">
                        <span className="-rotate-12 rounded-lg border-2 border-white bg-forest-700/85 px-3 py-1 text-xs font-bold uppercase tracking-wider text-white">
                          Carimbada
                        </span>
                      </span>
                    )}
                  </div>
                  <p className="mt-2 text-sm font-semibold leading-snug">{p.title}</p>
                  <p className="text-xs text-muted">{stamped ? "Vocês já foram" : "Falta conhecer"}</p>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      <section className="grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-2xl border border-line p-6">
          <h2 className="font-semibold">Seus benefícios</h2>
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {perks.map((p) => (
              <li key={p} className="flex gap-2.5 text-sm">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-forest-600" /> {p}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-line p-6">
          <h2 className="font-semibold">Assinatura</h2>
          {sub.canceledAt ? (
            <p className="mt-2 text-sm text-muted">Cancelamento registrado em {fullDate(sub.canceledAt)}. Você pode usar o clube até {fullDate(sub.endsAt)}.</p>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">Ao cancelar, o acesso segue até o fim do mês já pago. Escapadas já marcadas continuam valendo.</p>
              <div className="mt-4">
                <ActionButton action={cancelSubscription} variant="danger" confirm="Cancelar a assinatura do Clube Natura?">
                  Cancelar assinatura
                </ActionButton>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
