import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brl, cn, plural } from "@/lib/format";
import { Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { Kpi } from "@/components/dashboard/kpi";

export const metadata: Metadata = { title: "Origem dos hóspedes" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

const PERIODS = [
  { key: "30", label: "30 dias", days: 30 },
  { key: "90", label: "90 dias", days: 90 },
  { key: "365", label: "12 meses", days: 365 },
  { key: "tudo", label: "Tudo", days: 0 },
];
const STATUSES = [
  { key: "validas", label: "Pedidos e reservas", statuses: ["PENDENTE", "CONFIRMADA"] },
  { key: "confirmadas", label: "Só confirmadas", statuses: ["CONFIRMADA"] },
  { key: "todas", label: "Inclui recusadas e canceladas", statuses: ["PENDENTE", "CONFIRMADA", "RECUSADA", "CANCELADA"] },
];
const BANDS = [
  { label: "Até 200 km", sub: "bate e volta / fim de semana curto", max: 200 },
  { label: "200 a 500 km", sub: "um dia de estrada", max: 500 },
  { label: "500 a 1.000 km", sub: "viagem longa, vale parada", max: 1000 },
  { label: "Mais de 1.000 km", sub: "férias: dois dias de estrada", max: Infinity },
];

export default function OriginsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Origem dos hóspedes"
        subtitle="De onde as famílias estão saindo, a partir da cidade informada no pedido de reserva. Use para decidir onde anunciar e quais rotas destacar."
      />
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Report searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Report({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  await requireUser(["ADMIN"], "/admin/origens");
  const sp = await searchParams;
  const period = PERIODS.find((p) => p.key === str(sp.periodo)) ?? PERIODS[2];
  const status = STATUSES.find((s) => s.key === str(sp.status)) ?? STATUSES[0];
  const propertyId = str(sp.hospedagem) || undefined;

  const since = period.days ? daysAgo(period.days) : undefined;
  const [bookings, properties] = await Promise.all([
    db.booking.findMany({
      where: {
        status: { in: status.statuses },
        originCity: { not: null },
        ...(since ? { createdAt: { gte: since } } : {}),
        ...(propertyId ? { propertyId } : {}),
      },
      select: { originCity: true, originState: true, distanceKm: true, guests: true, totalPrice: true, clubNights: true },
    }),
    db.property.findMany({ where: { status: "PUBLICADO" }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
  ]);

  const total = bookings.length;
  const byCity = groupBy(bookings, (b) => `${b.originCity}${b.originState ? ` - ${b.originState}` : ""}`);
  const byState = groupBy(bookings, (b) => b.originState ?? "Não identificado");
  const withDistance = bookings.filter((b) => b.distanceKm != null);
  const avgKm = withDistance.length ? Math.round(withDistance.reduce((s, b) => s + b.distanceKm!, 0) / withDistance.length) : 0;
  const mg = bookings.filter((b) => b.originState === "MG").length;
  const bands = BANDS.map((band, i) => ({
    ...band,
    count: withDistance.filter((b) => b.distanceKm! <= band.max && (i === 0 || b.distanceKm! > BANDS[i - 1].max)).length,
  }));

  const link = (patch: Record<string, string | undefined>) => {
    const p = new URLSearchParams();
    const cur = { periodo: period.key, status: status.key, hospedagem: propertyId, ...patch };
    for (const [k, v] of Object.entries(cur)) if (v) p.set(k, v);
    return `/admin/origens?${p.toString()}`;
  };
  const chip = (active: boolean) =>
    cn("shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium", active ? "border-ink bg-ink text-white" : "border-line bg-white hover:border-ink");

  return (
    <div className="space-y-6">
      {/* Filtros numa linha */}
      <div className="flex flex-wrap items-center gap-2">
        {PERIODS.map((p) => (
          <Link key={p.key} href={link({ periodo: p.key })} className={chip(p.key === period.key)}>
            {p.label}
          </Link>
        ))}
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
        {STATUSES.map((s) => (
          <Link key={s.key} href={link({ status: s.key })} className={chip(s.key === status.key)}>
            {s.label}
          </Link>
        ))}
        <form action="/admin/origens" className="ml-auto">
          <input type="hidden" name="periodo" value={period.key} />
          <input type="hidden" name="status" value={status.key} />
          <select
            name="hospedagem"
            defaultValue={propertyId ?? ""}
            aria-label="Filtrar por hospedagem"
            className="h-9 rounded-full border border-line bg-white px-3 text-sm"
          >
            <option value="">Todas as hospedagens</option>
            {properties.map((p) => (
              <option key={p.id} value={p.id}>
                {p.title}
              </option>
            ))}
          </select>
          <button type="submit" className="ml-2 h-9 rounded-full border border-ink px-3 text-sm font-semibold">
            Filtrar
          </button>
        </form>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Pedidos com cidade informada" value={String(total)} hint={period.days ? `últimos ${period.label}` : "desde o início"} />
        <Kpi label="Cidades diferentes" value={String(byCity.length)} />
        <Kpi label="Distância média" value={`${avgKm.toLocaleString("pt-BR")} km`} hint="estimativa de estrada" />
        <Kpi label="Saem de Minas Gerais" value={total ? `${Math.round((mg / total) * 100)}%` : "–"} hint={`${total - mg} de outros estados`} />
      </div>

      {total === 0 ? (
        <Card className="p-10 text-center text-muted">Nenhum pedido com cidade informada nesse filtro.</Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
          <Card className="p-6">
            <h2 className="font-semibold">Cidades que mais enviam famílias</h2>
            <p className="mt-1 text-sm text-muted">Pedidos por cidade de saída · top 12</p>
            <Bars rows={byCity.slice(0, 12).map((r) => ({ ...r, extra: r.items[0]?.distanceKm ? `${r.items[0].distanceKm} km` : "" }))} total={total} />
          </Card>
          <div className="space-y-6">
            <Card className="p-6">
              <h2 className="font-semibold">Por estado</h2>
              <Bars rows={byState.map((r) => ({ ...r, extra: "" }))} total={total} />
            </Card>
            <Card className="p-6">
              <h2 className="font-semibold">Distância até o destino</h2>
              <p className="mt-1 text-sm text-muted">Ajuda a decidir o tom da comunicação: fim de semana ou férias.</p>
              <ul className="mt-4 space-y-3">
                {bands.map((b) => (
                  <li key={b.label} className="flex items-center justify-between gap-4 text-sm">
                    <span>
                      <span className="font-medium">{b.label}</span>
                      <span className="block text-xs text-muted">{b.sub}</span>
                    </span>
                    <span className="text-right font-semibold tabular-nums">
                      {withDistance.length ? Math.round((b.count / withDistance.length) * 100) : 0}%
                      <span className="block text-xs font-normal text-muted">{plural(b.count, "pedido", "pedidos")}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </div>
      )}

      {total > 0 && (
        <Card className="overflow-x-auto p-0">
          <table className="w-full min-w-[560px] text-sm">
            <caption className="px-6 pt-5 text-left font-semibold">Tabela completa</caption>
            <thead>
              <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                <th className="px-6 py-3 font-medium">Cidade</th>
                <th className="px-3 py-3 text-right font-medium">Pedidos</th>
                <th className="px-3 py-3 text-right font-medium">% do total</th>
                <th className="px-3 py-3 text-right font-medium">Pessoas</th>
                <th className="px-3 py-3 text-right font-medium">Pelo clube</th>
                <th className="px-6 py-3 text-right font-medium">Valor pago</th>
              </tr>
            </thead>
            <tbody>
              {byCity.map((r) => (
                <tr key={r.key} className="border-b border-line last:border-0">
                  <td className="px-6 py-2.5 font-medium">{r.key}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.count}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{Math.round((r.count / total) * 100)}%</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.items.reduce((s, b) => s + b.guests, 0)}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{r.items.filter((b) => b.clubNights > 0).length}</td>
                  <td className="px-6 py-2.5 text-right tabular-nums">{brl(r.items.reduce((s, b) => s + b.totalPrice, 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Card>
      )}
    </div>
  );
}

function groupBy<T>(items: T[], key: (t: T) => string) {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    map.set(k, [...(map.get(k) ?? []), it]);
  }
  return Array.from(map, ([k, list]) => ({ key: k, count: list.length, items: list })).sort((a, b) => b.count - a.count);
}

/** Barras horizontais de série única: cor única, rótulo e valor em texto. */
function Bars({ rows, total }: { rows: { key: string; count: number; extra: string }[]; total: number }) {
  const max = Math.max(...rows.map((r) => r.count), 1);
  return (
    <ul className="mt-5 space-y-2.5">
      {rows.map((r) => {
        const pct = Math.round((r.count / total) * 100);
        return (
          <li key={r.key} className="group grid grid-cols-[minmax(0,13rem)_1fr_auto] items-center gap-3 text-sm" title={`${r.key}: ${r.count} pedidos (${pct}%)`}>
            <span className="truncate">
              {r.key}
              {r.extra && <span className="ml-1 text-xs text-muted">{r.extra}</span>}
            </span>
            <span className="h-5 rounded-r bg-sand-100">
              <span className="block h-full rounded-r bg-forest-600 transition-colors group-hover:bg-forest-700" style={{ width: `${(r.count / max) * 100}%` }} />
            </span>
            <span className="w-16 text-right tabular-nums">
              <span className="font-semibold">{r.count}</span> <span className="text-xs text-muted">{pct}%</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

function daysAgo(days: number) {
  const d = new Date();
  d.setTime(d.getTime() - days * 86_400_000);
  return d;
}
