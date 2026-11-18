import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getOccupiedDays, getOwnerMetrics } from "@/lib/dashboard";
import { brl, cn } from "@/lib/format";
import { CURATION_STEPS, type Curation } from "@/lib/constants";
import { parseJsonObject } from "@/lib/format";
import { ButtonLink, Card, EmptyState, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { Kpi } from "@/components/dashboard/kpi";
import { ViewsChart } from "@/components/dashboard/views-chart";
import { OccupancyCalendar } from "@/components/dashboard/occupancy-calendar";
import { BookingList, bookingRowInclude } from "@/components/dashboard/booking-list";
import { PropertyStatusBadge } from "@/components/status-badges";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function OwnerHome({ searchParams }: { searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DashboardSkeleton />}>
      <Overview searchParams={searchParams} />
    </Suspense>
  );
}

function DashboardSkeleton() {
  return (
    <div className="space-y-6">
      <Skeleton className="h-8 w-64" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-32" />
        ))}
      </div>
      <Skeleton className="h-80" />
    </div>
  );
}

async function Overview({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const user = await requireUser(["OWNER", "ADMIN"], "/proprietario");
  const sp = await searchParams;
  const properties = await db.property.findMany({
    where: { ownerId: user.id },
    select: { id: true, title: true, slug: true, status: true, curation: true },
    orderBy: { createdAt: "asc" },
  });

  if (properties.length === 0) {
    return (
      <>
        <PageHeader title={`Olá, ${user.name.split(" ")[0]}`} />
        <EmptyState
          title="Você ainda não tem imóveis cadastrados"
          text="A equipe da Natura Explore cadastra o imóvel depois da visita de curadoria. Fale com a gente para agendar."
        />
      </>
    );
  }

  const selectedId = typeof sp.imovel === "string" && properties.some((p) => p.id === sp.imovel) ? sp.imovel : null;
  const selected = properties.find((p) => p.id === selectedId) ?? null;
  const ids = selected ? [selected.id] : properties.map((p) => p.id);

  const [metrics, pending, calendar] = await Promise.all([
    getOwnerMetrics(ids),
    db.booking.findMany({
      where: { propertyId: { in: ids }, status: "PENDENTE" },
      include: bookingRowInclude,
      orderBy: { checkIn: "asc" },
    }),
    getOccupiedDays(selected?.id ?? properties[0].id),
  ]);

  const pct = (n: number) => `${n.toFixed(1).replace(".", ",")}%`;

  return (
    <>
      <PageHeader
        title={`Olá, ${user.name.split(" ")[0]}`}
        subtitle="Como suas hospedagens estão indo nos últimos 30 dias."
        action={
          <ButtonLink href="/proprietario/reservas" variant="outline" size="sm">
            Ver todos os pedidos
          </ButtonLink>
        }
      />

      {properties.length > 1 && (
        <div className="scrollbar-none mb-6 flex gap-2 overflow-x-auto">
          <Chip href="/proprietario" active={!selected}>
            Todos os imóveis
          </Chip>
          {properties.map((p) => (
            <Chip key={p.id} href={`/proprietario?imovel=${p.id}`} active={selected?.id === p.id}>
              {p.title}
            </Chip>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Visualizações" value={metrics.views.toLocaleString("pt-BR")} delta={metrics.viewsDelta} hint="vs. 30 dias anteriores" />
        <Kpi label="Pedidos de reserva" value={String(metrics.requests30)} hint={`${pct(metrics.conversion)} das visualizações`} />
        <Kpi label={`Receita confirmada em ${metrics.monthLabel}`} value={brl(metrics.revenueMonth)} hint="check-ins do mês" />
        <Kpi label={`Ocupação em ${metrics.monthLabel}`} value={pct(metrics.occupancy)} hint="noites reservadas" />
      </div>

      <Card className="mt-6 p-5 sm:p-6">
        <h2 className="font-semibold">Visualizações por dia</h2>
        <p className="mb-4 text-sm text-muted">Quantas vezes a página {selected ? "da casa" : "das suas casas"} foi aberta na Natura Explore.</p>
        <ViewsChart data={metrics.series} />
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section>
          <h2 className="mb-3 font-semibold">
            Pedidos aguardando sua resposta {pending.length > 0 && <span className="text-clay-600">({pending.length})</span>}
          </h2>
          <BookingList bookings={pending} showProperty={!selected} empty="Nenhum pedido pendente. Tudo em dia!" />
        </section>
        <div className="space-y-6">
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 font-semibold">Calendário · {selected?.title ?? properties[0].title}</h2>
            <OccupancyCalendar {...calendar} />
          </Card>
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 font-semibold">Curadoria</h2>
            <ul className="space-y-4">
              {(selected ? [selected] : properties).map((p) => {
                const cur = parseJsonObject<Curation>(p.curation, {});
                const done = CURATION_STEPS.filter((s) => cur[s.key]).length;
                return (
                  <li key={p.id}>
                    <div className="flex items-center justify-between gap-3">
                      <Link href={`/hospedagens/${p.slug}`} className="text-sm font-medium hover:underline">
                        {p.title}
                      </Link>
                      <PropertyStatusBadge status={p.status} />
                    </div>
                    <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-sand-100">
                      <div className="h-full rounded-full bg-forest-600" style={{ width: `${(done / CURATION_STEPS.length) * 100}%` }} />
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      {done} de {CURATION_STEPS.length} etapas concluídas
                    </p>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

function Chip({ href, active, children }: { href: string; active: boolean; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className={cn(
        "shrink-0 rounded-full border px-4 py-2 text-sm font-medium transition-colors",
        active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink",
      )}
    >
      {children}
    </Link>
  );
}
