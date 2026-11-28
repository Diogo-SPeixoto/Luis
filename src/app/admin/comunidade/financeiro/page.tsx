import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Download } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brlCents } from "@/lib/community/calc";
import {
  COMMISSION_STATUS_LABEL,
  COMMISSION_STATUSES,
  PAYOUT_STATUS_LABEL,
  PIX_KEY_TYPE_LABEL,
  WALLET_TX_LABEL,
  type CommissionStatus,
  type PayoutStatus,
  type PixKeyType,
} from "@/lib/community/constants";
import { payoutPaidAction, payoutRejectAction } from "@/actions/community-admin";
import { brl, cn, fullDate } from "@/lib/format";
import { Badge, Input, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { InlineForm } from "@/components/admin/community-forms";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Financeiro da Comunidade" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const TABS = [
  { key: "saques", label: "Solicitações de Pix" },
  { key: "comissoes", label: "Comissões" },
  { key: "bonus", label: "Bônus e créditos" },
  { key: "movimentacoes", label: "Movimentações" },
];

export default function FinancePage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader
        title="Financeiro"
        subtitle="Comissões, saques via Pix, créditos convertidos e bônus. Todo valor tem origem rastreável."
        action={
          <div className="flex flex-wrap gap-2">
            {[
              ["comissoes", "Comissões"],
              ["saques", "Saques"],
              ["bonus", "Bônus"],
              ["movimentacoes", "Movimentações"],
            ].map(([tipo, label]) => (
              <a key={tipo} href={`/admin/comunidade/exportar?tipo=${tipo}`} className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-white px-3 py-2 text-sm font-semibold hover:border-ink">
                <Download className="h-4 w-4" /> {label} (CSV)
              </a>
            ))}
          </div>
        }
      />
      <CommunityAdminNav active="financeiro" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Finance searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Finance({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  await requireUser(["ADMIN"], "/admin/comunidade/financeiro");
  const sp = await searchParams;
  const tab = TABS.some((t) => t.key === sp.aba) ? String(sp.aba) : "saques";
  const status = typeof sp.status === "string" && (COMMISSION_STATUSES as readonly string[]).includes(sp.status) ? sp.status : undefined;

  const totals = await db.commission.groupBy({ by: ["status"], _sum: { amount: true }, _count: true });
  const sum = (s: string) => totals.find((t) => t.status === s)?._sum.amount ?? 0;

  return (
    <>
      <div className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
        {COMMISSION_STATUSES.map((s) => (
          <Link
            key={s}
            href={`/admin/comunidade/financeiro?aba=comissoes&status=${s}`}
            className="rounded-2xl border border-line bg-white p-3 hover:border-ink"
          >
            <p className="text-xs text-muted">{COMMISSION_STATUS_LABEL[s]}</p>
            <p className="font-semibold tabular-nums">{brlCents(sum(s))}</p>
          </Link>
        ))}
      </div>

      <div className="scrollbar-none mb-4 flex gap-1 overflow-x-auto">
        {TABS.map((t) => (
          <Link
            key={t.key}
            href={`/admin/comunidade/financeiro?aba=${t.key}`}
            className={cn("shrink-0 rounded-full px-4 py-2 text-sm font-medium", tab === t.key ? "bg-forest-700 text-white" : "border border-line bg-white")}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "saques" && <Payouts />}
      {tab === "comissoes" && <Commissions status={status} />}
      {tab === "bonus" && <Bonus />}
      {tab === "movimentacoes" && <Movements />}
    </>
  );
}

async function Payouts() {
  const payouts = await db.payout.findMany({
    include: { member: { include: { user: { select: { name: true } } } }, commissions: { select: { id: true, bookingId: true, amount: true } } },
    orderBy: [{ status: "desc" }, { requestedAt: "desc" }],
  });
  if (payouts.length === 0) return <Empty text="Nenhuma solicitação de Pix." />;
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {payouts.map((p) => (
        <div key={p.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
          <div className="min-w-0 flex-1 text-sm">
            <p className="font-semibold">
              <Link href={`/admin/comunidade/participantes/${p.memberId}`} className="hover:underline">
                {p.member.user.name}
              </Link>{" "}
              · {brlCents(p.amount)}
            </p>
            <p className="text-muted">
              Pix {PIX_KEY_TYPE_LABEL[p.pixKeyType as PixKeyType]}: <span className="font-mono text-ink">{p.pixKey}</span> · pedido em {fullDate(p.requestedAt)} ·{" "}
              {p.commissions.length} comissão(ões)
            </p>
            {p.receipt && <p className="text-xs text-muted">Comprovante: {p.receipt} · pago em {p.paidAt && fullDate(p.paidAt)}</p>}
            {p.adminNote && <p className="text-xs text-muted">Motivo: {p.adminNote}</p>}
          </div>
          <div className="flex flex-col items-start gap-2 lg:items-end">
            <Badge tone={p.status === "PAGO" ? "green" : p.status === "SOLICITADO" ? "amber" : "red"}>{PAYOUT_STATUS_LABEL[p.status as PayoutStatus]}</Badge>
            {p.status === "SOLICITADO" && (
              <>
                <InlineForm action={payoutPaidAction.bind(null, p.id)} submit="Marcar como pago" variant="primary" okText="Pago.">
                  <Input name="receipt" placeholder="ID da transação Pix / link do comprovante" className="h-9 w-64" required />
                </InlineForm>
                <InlineForm action={payoutRejectAction.bind(null, p.id)} submit="Recusar" variant="danger" okText="Recusado.">
                  <Input name="reason" placeholder="Motivo (ex.: chave inválida)" className="h-9 w-64" required />
                </InlineForm>
              </>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

async function Commissions({ status }: { status?: string }) {
  const list = await db.commission.findMany({
    where: status ? { status } : {},
    include: {
      member: { include: { user: { select: { name: true } } } },
      booking: { select: { checkIn: true, checkOut: true, totalPrice: true, status: true, paymentStatus: true, property: { select: { title: true } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 300,
  });
  if (list.length === 0) return <Empty text="Nenhuma comissão com esse filtro." />;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="border-b border-line bg-sand-50 text-left text-xs text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Criada</th>
            <th className="px-4 py-2 font-medium">Participante</th>
            <th className="px-4 py-2 font-medium">Reserva</th>
            <th className="px-4 py-2 text-right font-medium">Base</th>
            <th className="px-4 py-2 text-right font-medium">Comissão</th>
            <th className="px-4 py-2 font-medium">Status</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {list.map((c) => (
            <tr key={c.id}>
              <td className="px-4 py-2.5 text-muted">{fullDate(c.createdAt)}</td>
              <td className="px-4 py-2.5">
                <Link href={`/admin/comunidade/participantes/${c.memberId}`} className="hover:underline">
                  {c.member.user.name}
                </Link>
              </td>
              <td className="px-4 py-2.5">
                {c.booking.property.title}
                <span className="block text-xs text-muted">
                  {brl(c.booking.totalPrice)} · {c.booking.status} · pagamento {c.booking.paymentStatus}
                </span>
              </td>
              <td className="px-4 py-2.5 text-right tabular-nums">{brlCents(c.baseAmount)}</td>
              <td className="px-4 py-2.5 text-right font-semibold tabular-nums">{brlCents(c.amount)}</td>
              <td className="px-4 py-2.5">
                <Badge tone={c.status === "DISPONIVEL" ? "green" : c.status === "PENDENTE" ? "amber" : c.status === "CONTESTADO" ? "red" : "neutral"}>
                  {COMMISSION_STATUS_LABEL[c.status as CommissionStatus]}
                </Badge>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

async function Bonus() {
  const [lots, credits] = await Promise.all([
    db.bonusLot.findMany({ include: { user: { select: { name: true } }, campaign: { select: { name: true } } }, orderBy: { grantedAt: "desc" }, take: 300 }),
    db.creditLot.findMany({ include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 300 }),
  ]);
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <section>
        <h2 className="mb-2 font-semibold">Bônus Nature emitidos</h2>
        {lots.length === 0 ? (
          <Empty text="Nenhum bônus emitido." />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white text-sm">
            {lots.map((l) => (
              <li key={l.id} className="flex justify-between gap-3 p-3">
                <span>
                  {l.user.name} · <span className="text-muted">{l.campaign.name}</span>
                  <span className="block text-xs text-muted">
                    Concedido {fullDate(l.grantedAt)} · vence {fullDate(l.expiresAt)}
                  </span>
                </span>
                <span className="text-right">
                  <span className="font-semibold tabular-nums">{brlCents(l.amount)}</span>
                  <span className="block text-xs text-muted">
                    saldo {brlCents(l.remaining)} · {l.status === "EXPIRADO" ? "vencido" : l.status === "ESGOTADO" ? "usado" : "ativo"}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section>
        <h2 className="mb-2 font-semibold">Créditos Nature (comissões convertidas)</h2>
        {credits.length === 0 ? (
          <Empty text="Nenhuma conversão ainda." />
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white text-sm">
            {credits.map((c) => (
              <li key={c.id} className="flex justify-between gap-3 p-3">
                <span>
                  {c.user.name}
                  <span className="block text-xs text-muted">Convertido em {fullDate(c.createdAt)}</span>
                </span>
                <span className="text-right">
                  <span className="font-semibold tabular-nums">{brlCents(c.amount)}</span>
                  <span className="block text-xs text-muted">saldo {brlCents(c.remaining)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

async function Movements() {
  const txs = await db.walletTransaction.findMany({ include: { user: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 300 });
  if (txs.length === 0) return <Empty text="Nenhuma movimentação." />;
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white text-sm">
      {txs.map((t) => (
        <li key={t.id} className="flex justify-between gap-3 p-3">
          <span className="min-w-0">
            {t.user.name} · {WALLET_TX_LABEL[t.type] ?? t.type} <span className="text-xs text-muted">({t.bucket})</span>
            <span className="block truncate text-xs text-muted">
              {fullDate(t.createdAt)} · {t.description}
            </span>
          </span>
          <span className="shrink-0 tabular-nums">{t.amount === 0 ? "—" : `${t.amount > 0 ? "+" : "−"} ${brlCents(Math.abs(t.amount))}`}</span>
        </li>
      ))}
    </ul>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">{text}</p>;
}
