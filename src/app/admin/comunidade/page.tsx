import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { getProgramIndicators } from "@/lib/community/admin-queries";
import { runCommunityMaintenance } from "@/lib/community/service";
import { brlCents } from "@/lib/community/calc";
import { CATEGORY_LABEL, type MemberCategory } from "@/lib/community/constants";
import { maintenanceAction } from "@/actions/community-admin";
import { brl } from "@/lib/format";
import { Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { Kpi } from "@/components/dashboard/kpi";
import { ActionButton } from "@/components/action-button";
import { CommunityAdminNav, pct } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Comunidade" };

export default function CommunityAdminPage() {
  return (
    <>
      <PageHeader
        title="Nature Explore Comunidade"
        subtitle="Quem realmente gera reservas, quanto custa e quanto retorna."
        action={
          <ActionButton action={maintenanceAction} variant="outline">
            Processar liberações e vencimentos
          </ActionButton>
        }
      />
      <CommunityAdminNav active="visao" />
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Indicators />
      </Suspense>
    </>
  );
}

async function Indicators() {
  await connection();
  await requireUser(["ADMIN"], "/admin/comunidade");
  await runCommunityMaintenance();
  const k = await getProgramIndicators();

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Participantes ativos" value={String(k.members.active)} hint={`${k.members.total} no total · ${k.members.withSales} já geraram vendas`} />
        <Kpi label="Taxa de conversão dos links" value={pct(k.conversion)} hint={`${k.referredBookings} reservas / ${k.clicks} cliques`} />
        <Kpi label="Receita gerada pelo programa" value={brl(k.revenue)} hint={`${k.completedBookings} reservas indicadas concluídas`} />
        <Kpi label="Custo por reserva indicada" value={k.cac == null ? "—" : brlCents(k.cac)} hint="comissão + bônus ÷ reservas concluídas" />
      </div>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Comissões geradas" value={brlCents(k.commissions.generated)} hint={`${brlCents(k.commissions.pending)} pendentes · ${brlCents(k.commissions.available)} disponíveis`} />
        <Kpi label="Comissões pagas (Pix)" value={brlCents(k.commissions.paid)} hint={`${brlCents(k.commissions.requested)} aguardando pagamento`} />
        <Kpi label="Créditos usados em reservas" value={brlCents(k.creditsUsed)} hint={`${brlCents(k.commissions.converted)} convertidos no total`} />
        <Kpi label="Bônus emitidos (custo de campanhas)" value={brlCents(k.bonus.granted)} hint={`${brlCents(k.bonus.used)} usados · ${brlCents(k.bonus.expired)} vencidos`} />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="overflow-hidden">
          <div className="flex items-center justify-between p-5">
            <div>
              <h2 className="font-semibold">Quem mais gera reservas</h2>
              <p className="text-sm text-muted">Ordenado por receita de estadias concluídas.</p>
            </div>
            <Link href="/admin/comunidade/participantes" className="text-sm font-semibold underline">
              Todos
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="border-y border-line bg-sand-50 text-left text-xs text-muted">
                <tr>
                  <th className="px-5 py-2 font-medium">Participante</th>
                  <th className="px-3 py-2 text-right font-medium">Cliques</th>
                  <th className="px-3 py-2 text-right font-medium">Cadastros</th>
                  <th className="px-3 py-2 text-right font-medium">Reservas</th>
                  <th className="px-3 py-2 text-right font-medium">Concluídas</th>
                  <th className="px-3 py-2 text-right font-medium">Receita</th>
                  <th className="px-5 py-2 text-right font-medium">Comissão</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {k.ranking.slice(0, 10).map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-2.5">
                      <Link href={`/admin/comunidade/participantes/${r.id}`} className="font-medium hover:underline">
                        {r.name}
                      </Link>
                      <span className="block text-xs text-muted">{CATEGORY_LABEL[r.category as MemberCategory]}</span>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{r.clicks}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{r.referred}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{r.bookings}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{r.completed}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{brl(r.revenue)}</td>
                    <td className="px-5 py-2.5 text-right tabular-nums">{brlCents(r.commissions)}</td>
                  </tr>
                ))}
                {k.ranking.length === 0 && (
                  <tr>
                    <td colSpan={7} className="px-5 py-8 text-center text-muted">
                      Nenhum participante ainda.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-6">
          <Card className="p-5">
            <h2 className="font-semibold">Participantes por categoria</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {(Object.keys(k.members.byCategory) as MemberCategory[]).map((c) => (
                <li key={c} className="flex justify-between">
                  <span>{CATEGORY_LABEL[c]}</span>
                  <span className="font-semibold tabular-nums">{k.members.byCategory[c]}</span>
                </li>
              ))}
            </ul>
            {k.members.creatorsPending > 0 && (
              <Link href="/admin/comunidade/participantes?criador=PENDENTE" className="mt-4 block rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900 ring-1 ring-amber-100">
                {k.members.creatorsPending} candidatura(s) de Criador Parceiro aguardando análise →
              </Link>
            )}
          </Card>
          <Card className="p-5">
            <h2 className="font-semibold">Recorrência</h2>
            <p className="mt-1 text-sm text-muted">Hóspedes com 2+ estadias concluídas.</p>
            <p className="mt-3 text-3xl font-semibold">{pct(k.recurrence.rate)}</p>
            <p className="text-xs text-muted">
              {k.recurrence.returning} de {k.recurrence.travelers} hóspedes da plataforma · {k.recurrence.referredReturning} de {k.recurrence.referred} clientes
              indicados voltaram
            </p>
          </Card>
        </div>
      </div>

      <Card className="overflow-hidden">
        <h2 className="p-5 font-semibold">Desempenho por hospedagem (reservas indicadas)</h2>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead className="border-y border-line bg-sand-50 text-left text-xs text-muted">
              <tr>
                <th className="px-5 py-2 font-medium">Hospedagem</th>
                <th className="px-3 py-2 text-right font-medium">Reservas</th>
                <th className="px-3 py-2 text-right font-medium">Concluídas</th>
                <th className="px-3 py-2 text-right font-medium">Receita</th>
                <th className="px-5 py-2 text-right font-medium">Comissões</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {k.byProperty.map((p) => (
                <tr key={p.title}>
                  <td className="px-5 py-2.5 font-medium">{p.title}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{p.bookings}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{p.completed}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{brl(p.revenue)}</td>
                  <td className="px-5 py-2.5 text-right tabular-nums">{brlCents(p.commissions)}</td>
                </tr>
              ))}
              {k.byProperty.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-5 py-8 text-center text-muted">
                    Nenhuma reserva indicada ainda.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
