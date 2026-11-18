import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOwnerMetrics } from "@/lib/dashboard";
import { PROPERTY_STATUSES, PROPERTY_STATUS_LABEL } from "@/lib/constants";
import { brl } from "@/lib/format";
import { ButtonLink, Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { Kpi } from "@/components/dashboard/kpi";
import { ViewsChart } from "@/components/dashboard/views-chart";
import { BookingList, bookingRowInclude } from "@/components/dashboard/booking-list";

export default function AdminHome() {
  return (
    <>
      <PageHeader
        title="Visão geral"
        subtitle="Toda a plataforma nos últimos 30 dias."
        action={
          <ButtonLink href="/admin/imoveis/novo" size="sm">
            Nova hospedagem
          </ButtonLink>
        }
      />
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Overview />
      </Suspense>
    </>
  );
}

async function Overview() {
  await connection();
  await requireUser(["ADMIN"], "/admin");
  const [byStatus, published, pending, experiences, owners] = await Promise.all([
    db.property.groupBy({ by: ["status"], _count: true }),
    db.property.findMany({ where: { status: "PUBLICADO" }, select: { id: true } }),
    db.booking.findMany({ where: { status: "PENDENTE" }, include: bookingRowInclude, orderBy: { createdAt: "desc" }, take: 5 }),
    db.experience.count({ where: { status: "PUBLICADO" } }),
    db.user.count({ where: { role: "OWNER" } }),
  ]);
  const metrics = await getOwnerMetrics(published.map((p) => p.id));
  const count = (s: string) => byStatus.find((b) => b.status === s)?._count ?? 0;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Visualizações" value={metrics.views.toLocaleString("pt-BR")} delta={metrics.viewsDelta} hint="vs. 30 dias anteriores" />
        <Kpi label="Pedidos de reserva" value={String(metrics.requests30)} hint={`${pending.length ? "há pedidos aguardando" : "nenhum pendente"}`} />
        <Kpi label={`Receita confirmada em ${metrics.monthLabel}`} value={brl(metrics.revenueMonth)} hint="hospedagens + experiências" />
        <Kpi label="Na plataforma" value={String(published.length)} hint={`hospedagens · ${experiences} experiências · ${owners} proprietários`} />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">Visualizações por dia</h2>
          <p className="mb-4 text-sm text-muted">Páginas de hospedagens publicadas.</p>
          <ViewsChart data={metrics.series} />
        </Card>
        <Card className="p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-semibold">Funil da curadoria</h2>
            <Link href="/admin/curadoria" className="text-sm font-semibold underline">
              Abrir
            </Link>
          </div>
          <ul className="mt-5 space-y-4">
            {PROPERTY_STATUSES.map((s) => {
              const n = count(s);
              const max = Math.max(1, ...PROPERTY_STATUSES.map(count));
              return (
                <li key={s}>
                  <div className="flex justify-between text-sm">
                    <span>{PROPERTY_STATUS_LABEL[s]}</span>
                    <span className="font-semibold tabular-nums">{n}</span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-sand-100">
                    <div className="h-full rounded-full bg-forest-600" style={{ width: `${(n / max) * 100}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="font-semibold">Pedidos aguardando resposta</h2>
          <Link href="/admin/reservas?status=PENDENTE" className="text-sm font-semibold underline">
            Ver todos
          </Link>
        </div>
        <BookingList bookings={pending} empty="Nenhum pedido pendente." />
      </section>
    </>
  );
}
