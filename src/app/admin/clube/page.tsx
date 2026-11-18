import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { addMonthsUTC, creditState } from "@/lib/club";
import { brl, fullDate, parseJsonArray, plural } from "@/lib/format";
import { Badge, Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { Kpi } from "@/components/dashboard/kpi";
import { PlanForm } from "@/components/admin/plan-form";

export const metadata: Metadata = { title: "Clube Natura" };

export default function ClubAdminPage() {
  return (
    <>
      <PageHeader title="Clube Natura" subtitle="Assinantes, receita recorrente, uso das escapadas e configuração dos planos." />
      <Suspense fallback={<Skeleton className="h-[700px]" />}>
        <Dashboard />
      </Suspense>
    </>
  );
}

function monthsPaid(start: Date, end: Date, now: Date) {
  const until = end < now ? end : now;
  let n = 0;
  while (addMonthsUTC(start, n) <= until && n < 36) n++;
  return n; // a mensalidade é cobrada no início de cada mês do ciclo
}

async function Dashboard() {
  await connection();
  await requireUser(["ADMIN"], "/admin/clube");
  const now = new Date();
  const [plans, subs] = await Promise.all([
    db.clubPlan.findMany({ orderBy: [{ position: "asc" }] }),
    db.subscription.findMany({
      include: {
        user: { select: { name: true, avatarUrl: true, email: true } },
        plan: { select: { name: true } },
        credits: { include: { booking: { select: { status: true, clubPayout: true, totalPrice: true, checkIn: true } } } },
      },
      orderBy: { startedAt: "desc" },
    }),
  ]);

  const active = subs.filter((s) => s.status === "ATIVA" && s.endsAt > now);
  const mrr = active.filter((s) => !s.canceledAt).reduce((sum, s) => sum + s.monthlyPrice, 0);

  const perPlan = plans.map((plan) => {
    const list = subs.filter((s) => s.planId === plan.id);
    const credits = list.flatMap((s) => s.credits.map((c) => ({ ...c, state: creditState(c, now) })));
    const used = credits.filter((c) => c.state === "USADO");
    const expired = credits.filter((c) => c.state === "EXPIRADO");
    const revenue = list.reduce((sum, s) => sum + monthsPaid(s.startedAt, s.endsAt, now) * s.monthlyPrice, 0);
    const cost = used.reduce((sum, c) => sum + (c.booking?.clubPayout ?? 0), 0);
    const extras = used.reduce((sum, c) => sum + (c.booking?.totalPrice ?? 0), 0);
    return {
      plan,
      active: list.filter((s) => s.status === "ATIVA" && s.endsAt > now).length,
      mrr: list.filter((s) => s.status === "ATIVA" && s.endsAt > now && !s.canceledAt).reduce((a, s) => a + s.monthlyPrice, 0),
      used: used.length,
      expired: expired.length,
      upcoming: credits.filter((c) => c.state === "AGUARDANDO" || (c.state === "USADO" && c.booking && c.booking.checkIn > now)).length,
      revenue,
      cost,
      extras,
    };
  });
  const totals = perPlan.reduce(
    (t, p) => ({ used: t.used + p.used, expired: t.expired + p.expired, revenue: t.revenue + p.revenue, cost: t.cost + p.cost, extras: t.extras + p.extras }),
    { used: 0, expired: 0, revenue: 0, cost: 0, extras: 0 },
  );
  const breakage = totals.used + totals.expired ? Math.round((totals.expired / (totals.used + totals.expired)) * 100) : 0;
  const margin = totals.revenue ? Math.round(((totals.revenue - totals.cost) / totals.revenue) * 100) : 0;

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Assinantes ativos" value={String(active.length)} hint={`${active.filter((s) => s.canceledAt).length} cancelando no fim do mês`} />
        <Kpi label="Receita recorrente mensal" value={brl(mrr)} hint={`${brl(mrr * 12)} por ano`} />
        <Kpi label="Escapadas não usadas" value={`${breakage}%`} hint={`${totals.expired} de ${totals.used + totals.expired} créditos vencidos`} />
        <Kpi label="Margem das mensalidades" value={`${margin}%`} hint={`${brl(totals.revenue)} recebidos · ${brl(totals.cost)} repassados`} />
      </div>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[760px] text-sm">
          <caption className="px-6 pt-5 text-left font-semibold">Resultado por plano (desde o lançamento)</caption>
          <thead>
            <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
              <th className="px-6 py-3 font-medium">Plano</th>
              <th className="px-3 py-3 text-right font-medium">Ativos</th>
              <th className="px-3 py-3 text-right font-medium">Receita/mês</th>
              <th className="px-3 py-3 text-right font-medium">Escapadas feitas</th>
              <th className="px-3 py-3 text-right font-medium">Não usadas</th>
              <th className="px-3 py-3 text-right font-medium">Mensalidades</th>
              <th className="px-3 py-3 text-right font-medium">Repasse anfitriões</th>
              <th className="px-6 py-3 text-right font-medium">Extras vendidos</th>
            </tr>
          </thead>
          <tbody>
            {perPlan.map((p) => (
              <tr key={p.plan.id} className="border-b border-line last:border-0">
                <td className="px-6 py-3 font-medium">
                  {p.plan.name} <span className="text-xs font-normal text-muted">· {brl(p.plan.monthlyPrice)}/mês</span>
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{p.active}</td>
                <td className="px-3 py-3 text-right tabular-nums">{brl(p.mrr)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{p.plan.creditsPerYear ? p.used : "–"}</td>
                <td className="px-3 py-3 text-right tabular-nums">
                  {p.plan.creditsPerYear ? `${p.expired} (${p.used + p.expired ? Math.round((p.expired / (p.used + p.expired)) * 100) : 0}%)` : "–"}
                </td>
                <td className="px-3 py-3 text-right tabular-nums">{brl(p.revenue)}</td>
                <td className="px-3 py-3 text-right tabular-nums">{brl(p.cost)}</td>
                <td className="px-6 py-3 text-right tabular-nums">{brl(p.extras)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="space-y-4">
          <h2 className="text-lg font-semibold">Planos</h2>
          <p className="-mt-2 text-sm text-muted">
            Mudanças de preço valem para novos assinantes (quem já assinou mantém o valor). Regras e benefícios valem para todos.
          </p>
          {plans.map((plan) => (
            <Card key={plan.id} className="p-0">
              <details>
                <summary className="flex cursor-pointer list-none flex-wrap items-center gap-3 p-5">
                  <span className="font-semibold">{plan.name}</span>
                  {plan.highlighted && <Badge tone="clay">Destaque</Badge>}
                  {!plan.active && <Badge>Fora de venda</Badge>}
                  <span className="text-sm text-muted">
                    {brl(plan.monthlyPrice)}/mês ·{" "}
                    {plan.creditsPerYear
                      ? `${plan.creditsPerYear} escapadas de ${plural(plan.nightsPerCredit, "noite", "noites")}`
                      : "só benefícios"}
                  </span>
                  <span className="ml-auto text-sm font-semibold underline">Editar</span>
                </summary>
                <div className="border-t border-line p-5">
                  <PlanForm plan={{ ...plan, perks: parseJsonArray(plan.perks) }} />
                </div>
              </details>
            </Card>
          ))}
          <Card className="p-0">
            <details>
              <summary className="cursor-pointer list-none p-5 text-sm font-semibold text-forest-700">+ Novo plano</summary>
              <div className="border-t border-line p-5">
                <PlanForm />
              </div>
            </details>
          </Card>
        </section>

        <aside className="space-y-6">
          <Strategy />
          <Card className="p-5">
            <h2 className="font-semibold">Assinantes recentes</h2>
            <ul className="mt-3 divide-y divide-line">
              {subs.slice(0, 10).map((s) => {
                const used = s.credits.filter((c) => creditState(c, now) === "USADO").length;
                return (
                  <li key={s.id} className="flex items-center gap-3 py-3">
                    {s.user.avatarUrl ? (
                      <Image src={s.user.avatarUrl} alt="" width={36} height={36} className="h-9 w-9 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-forest-700 text-sm text-white">{s.user.name[0]}</span>
                    )}
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="truncate font-medium">{s.user.name}</p>
                      <p className="text-xs text-muted">
                        {s.plan.name} · desde {fullDate(s.startedAt)}
                        {s.credits.length > 0 && ` · ${used}/${s.credits.length} escapadas`}
                      </p>
                    </div>
                    {s.canceledAt ? <Badge tone="red">Cancelando</Badge> : s.endsAt > now ? <Badge tone="green">Ativa</Badge> : <Badge>Encerrada</Badge>}
                  </li>
                );
              })}
            </ul>
          </Card>
        </aside>
      </div>
    </div>
  );
}

function Strategy() {
  return (
    <div className="rounded-2xl bg-forest-800 p-5 text-white">
      <h2 className="font-semibold">Como o clube ganha dinheiro</h2>
      <ul className="mt-3 space-y-2.5 text-sm leading-relaxed text-white/85">
        <li>
          <strong className="text-white">Três degraus.</strong> O Raiz (R$ 39) traz gente para o clube sem custo de hospedagem. O Escapadas
          vende noites de domingo a quinta, que hoje ficam vazias. O Família Natura é o produto completo.
        </li>
        <li>
          <strong className="text-white">Preço por casa, não por pessoa.</strong> Cobrar por pessoa pune justamente a família, que é o nosso
          público. O plano define até quantas pessoas cabem.
        </li>
        <li>
          <strong className="text-white">Crédito que vence.</strong> Mês sem viagem é margem. No Escapadas o crédito vale só no mês; no
          Família ele espera até o mês seguinte (é um benefício que justifica o preço maior e reduz cancelamentos).
        </li>
        <li>
          <strong className="text-white">Repasse menor ao anfitrião</strong> (55–65% da diária) em troca de ocupação garantida no meio da semana.
        </li>
        <li>
          <strong className="text-white">Uma casa diferente por viagem.</strong> O passaporte espalha a demanda entre os anfitriões e mantém a
          novidade. Cada cidade nova aumenta o valor do clube sem aumentar o preço.
        </li>
        <li>
          <strong className="text-white">Fidelidade de 12 meses</strong> com cobrança mensal garante receita previsível. Sugestão: multa de 20%
          das parcelas restantes (validar com o jurídico).
        </li>
      </ul>
    </div>
  );
}
