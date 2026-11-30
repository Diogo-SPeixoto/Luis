import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { walletBalances } from "@/lib/community/service";
import { brlCents, formatBps } from "@/lib/community/calc";
import {
  CATEGORY_LABEL,
  COMMISSION_STATUS_LABEL,
  CREATOR_STATUS_LABEL,
  MEMBER_CATEGORIES,
  MEMBER_STATUS_LABEL,
  PARTNERSHIP_KIND_LABEL,
  PARTNERSHIP_KINDS,
  PARTNERSHIP_STATUSES,
  PAYOUT_STATUS_LABEL,
  PIX_KEY_TYPE_LABEL,
  WALLET_TX_LABEL,
  type CommissionStatus,
  type CreatorStatus,
  type MemberCategory,
  type MemberStatus,
  type PartnershipKind,
  type PayoutStatus,
  type PixKeyType,
} from "@/lib/community/constants";
import {
  contestAction,
  createPartnershipAction,
  creatorDecisionAction,
  grantBonusAction,
  memberStatusAction,
  partnershipStatusAction,
  resolveContestAction,
  setCategoryAction,
} from "@/actions/community-admin";
import { brl, dateRange, fullDate, parseJsonObject } from "@/lib/format";
import { Badge, Card, Input, Select, Skeleton, Textarea } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/action-button";
import { InlineForm } from "@/components/admin/community-forms";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Participante" };

type Params = Promise<{ id: string }>;

export default function MemberPage({ params }: { params: Params }) {
  return (
    <>
      <CommunityAdminNav active="participantes" />
      <Suspense fallback={<Skeleton className="h-[700px]" />}>
        <Member params={params} />
      </Suspense>
    </>
  );
}

async function Member({ params }: { params: Params }) {
  await connection();
  await requireUser(["ADMIN"]);
  const { id } = await params;
  const m = await db.communityMember.findUnique({
    where: { id },
    include: {
      user: { select: { id: true, name: true, email: true, phone: true, createdAt: true } },
      referrals: { include: { referredUser: { select: { name: true, email: true } } }, orderBy: { createdAt: "desc" } },
      commissions: {
        include: { booking: { include: { property: { select: { title: true } }, guest: { select: { name: true } } } }, campaign: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
      },
      payouts: { orderBy: { requestedAt: "desc" } },
      partnerships: { orderBy: { createdAt: "desc" } },
      _count: { select: { clicks: true } },
    },
  });
  if (!m) notFound();
  const [wallet, transactions, campaigns, logs, qrClicks] = await Promise.all([
    walletBalances(m.userId),
    db.walletTransaction.findMany({ where: { userId: m.userId }, orderBy: { createdAt: "desc" }, take: 60 }),
    db.campaign.findMany({ where: { status: "ATIVA" }, orderBy: { name: "asc" } }),
    db.auditLog.findMany({ where: { entityId: m.id }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.referralClick.count({ where: { memberId: m.id, source: "QR" } }),
  ]);
  const profile = parseJsonObject<{ links?: string; audience?: string; niche?: string; about?: string }>(m.creatorProfile, {});
  const done = m.commissions.filter((c) => c.status !== "CANCELADA" && c.booking.status === "CONFIRMADA" && c.booking.checkOut <= new Date());

  return (
    <div className="space-y-6">
      <PageHeader
        title={m.user.name}
        subtitle={`${m.user.email} · código ${m.code} · no programa desde ${fullDate(m.createdAt)} · regulamento ${m.termsVersion} aceito em ${fullDate(m.termsAcceptedAt)}`}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="green" className="px-3 py-1.5 text-sm">
          {CATEGORY_LABEL[m.category as MemberCategory]}
        </Badge>
        {m.verifiedTraveler && <Badge tone="clay">Experiência verificada</Badge>}
        {m.ambassadorSince && <Badge tone="neutral">Embaixador desde {fullDate(m.ambassadorSince)} ({m.ambassadorSource === "AUTO" ? "automático" : "manual"})</Badge>}
        <Badge tone={m.status === "ATIVO" ? "green" : "red"}>{MEMBER_STATUS_LABEL[m.status as MemberStatus]}</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Mini label="Cliques" value={`${m._count.clicks}`} hint={`${qrClicks} pelo QR Code`} />
        <Mini label="Cadastros indicados" value={`${m.referrals.length}`} />
        <Mini label="Reservas atribuídas" value={`${m.commissions.filter((c) => c.status !== "CANCELADA").length}`} hint={`${done.length} concluídas`} />
        <Mini label="Receita gerada" value={brl(done.reduce((s, c) => s + c.booking.totalPrice, 0))} />
        <Mini
          label="Carteira"
          value={brlCents(wallet.commission.available)}
          hint={`disponível · ${brlCents(wallet.credits)} créditos · ${brlCents(wallet.bonus)} bônus`}
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">Categoria e status</h2>
          <div className="flex flex-wrap gap-2">
            {MEMBER_CATEGORIES.filter((c) => c !== m.category && c !== "CRIADOR").map((c) => (
              <ActionButton key={c} action={setCategoryAction.bind(null, m.id, c)} confirm={`Mudar categoria para ${CATEGORY_LABEL[c]}?`}>
                Tornar {CATEGORY_LABEL[c]}
              </ActionButton>
            ))}
            {m.status === "ATIVO" ? (
              <ActionButton action={memberStatusAction.bind(null, m.id, "SUSPENSO")} variant="danger" confirm="Suspender este participante? O link deixa de registrar cliques.">
                Suspender
              </ActionButton>
            ) : (
              <ActionButton action={memberStatusAction.bind(null, m.id, "ATIVO")} variant="primary">
                Reativar
              </ActionButton>
            )}
          </div>

          <div className="border-t border-line pt-4">
            <h3 className="text-sm font-semibold">Criador Parceiro</h3>
            <p className="mt-1 text-sm text-muted">{m.creatorStatus ? CREATOR_STATUS_LABEL[m.creatorStatus as CreatorStatus] : "Sem candidatura"}</p>
            {m.creatorStatus && (
              <dl className="mt-2 space-y-1 rounded-xl bg-sand-50 p-3 text-sm">
                {profile.links && (
                  <div>
                    <dt className="text-xs text-muted">Links</dt>
                    <dd className="whitespace-pre-line break-all">{profile.links}</dd>
                  </div>
                )}
                {profile.audience && <div><dt className="text-xs text-muted">Audiência</dt><dd>{profile.audience}</dd></div>}
                {profile.niche && <div><dt className="text-xs text-muted">Nicho</dt><dd>{profile.niche}</dd></div>}
                {profile.about && <div><dt className="text-xs text-muted">Sobre</dt><dd>{profile.about}</dd></div>}
              </dl>
            )}
            <div className="mt-3 flex flex-wrap gap-2">
              {m.creatorStatus !== "APROVADO" && (
                <ActionButton action={creatorDecisionAction.bind(null, m.id, "APROVADO")} variant="primary" confirm="Aprovar como Criador Parceiro?">
                  Aprovar como Criador
                </ActionButton>
              )}
              {m.creatorStatus === "PENDENTE" && (
                <ActionButton action={creatorDecisionAction.bind(null, m.id, "RECUSADO")} variant="danger">
                  Recusar candidatura
                </ActionButton>
              )}
              {m.creatorStatus === "APROVADO" && (
                <ActionButton action={creatorDecisionAction.bind(null, m.id, "SUSPENSO")} variant="danger" confirm="Suspender a parceria de criador?">
                  Suspender parceria
                </ActionButton>
              )}
            </div>
          </div>

          <div className="border-t border-line pt-4 text-sm">
            <h3 className="font-semibold">Chave Pix</h3>
            <p className="mt-1 text-muted">
              {m.pixKey ? `${PIX_KEY_TYPE_LABEL[m.pixKeyType as PixKeyType]}: ${m.pixKey}` : "Não cadastrada"}
            </p>
          </div>
        </Card>

        <Card className="space-y-4 p-5">
          <h2 className="font-semibold">Conceder Bônus Nature</h2>
          <p className="text-sm text-muted">Benefício promocional vinculado a uma campanha ativa (a validade e os limites vêm dela). Bônus concedido não pode ser cancelado.</p>
          {campaigns.length === 0 ? (
            <p className="text-sm text-muted">
              Nenhuma campanha ativa. <Link href="/admin/comunidade/campanhas/nova" className="font-semibold underline">Criar campanha</Link>
            </p>
          ) : (
            <InlineForm action={grantBonusAction.bind(null, m.userId)} submit="Conceder bônus" variant="primary" okText="Bônus concedido." confirm="Conceder o bônus? Ele não poderá ser cancelado.">
              <Select name="campaignId" className="sm:w-56">
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.bonusValidityDays} dias)
                  </option>
                ))}
              </Select>
              <Input name="amount" inputMode="decimal" placeholder="Valor (R$)" className="w-32" required />
            </InlineForm>
          )}

          <div className="border-t border-line pt-4">
            <h2 className="font-semibold">Parcerias (separadas da comissão)</h2>
            <InlineForm action={createPartnershipAction.bind(null, m.id)} submit="Registrar" okText="Registrado." className="mt-3">
              <Select name="kind" className="sm:w-56">
                {PARTNERSHIP_KINDS.map((k) => (
                  <option key={k} value={k}>
                    {PARTNERSHIP_KIND_LABEL[k]}
                  </option>
                ))}
              </Select>
              <Input name="title" placeholder="Título (ex.: Fim de semana na Casa X)" required className="sm:flex-1" />
              <Input name="value" inputMode="decimal" placeholder="Valor (R$)" className="w-32" />
              <Textarea name="description" placeholder="Detalhes, datas, entregas combinadas" className="min-h-16 w-full" />
            </InlineForm>
            <ul className="mt-3 space-y-2">
              {m.partnerships.map((p) => (
                <li key={p.id} className="rounded-xl border border-line p-3 text-sm">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium">
                      {p.title} <span className="text-xs text-muted">· {PARTNERSHIP_KIND_LABEL[p.kind as PartnershipKind]}</span>
                    </span>
                    <span className="flex flex-wrap gap-1">
                      {PARTNERSHIP_STATUSES.filter((s) => s !== p.status).map((s) => (
                        <ActionButton key={s} action={partnershipStatusAction.bind(null, p.id, s)} variant="ghost">
                          {s.charAt(0) + s.slice(1).toLowerCase()}
                        </ActionButton>
                      ))}
                    </span>
                  </div>
                  <p className="text-xs text-muted">
                    Status: {p.status}
                    {p.value != null && ` · ${brlCents(p.value)}`}
                    {p.description && ` · ${p.description}`}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <h2 className="p-5 font-semibold">Reservas e comissões</h2>
        {m.commissions.length === 0 ? (
          <p className="px-5 pb-6 text-sm text-muted">Nenhuma reserva atribuída.</p>
        ) : (
          <div className="divide-y divide-line border-t border-line">
            {m.commissions.map((c) => (
              <div key={c.id} className="flex flex-col gap-3 p-4 lg:flex-row lg:items-center">
                <div className="min-w-0 flex-1 text-sm">
                  <p className="font-medium">
                    {c.booking.property.title} · {c.booking.guest.name}
                  </p>
                  <p className="text-muted">
                    {dateRange(c.booking.checkIn, c.booking.checkOut)} · reserva {brl(c.booking.totalPrice)} ({c.booking.status}, pagamento {c.booking.paymentStatus}
                    {c.booking.refundedAmount ? `, reembolso ${brl(c.booking.refundedAmount)}` : ""})
                  </p>
                  <p className="text-xs text-muted">
                    Atribuição: {c.attributionSource === "CLIQUE" ? "último clique" : "link do cadastro"} em {fullDate(c.attributedAt)} · {formatBps(c.rateBps)} ×{" "}
                    {brlCents(c.baseAmount)}
                    {c.campaign && ` · campanha ${c.campaign.name}`}
                    {c.note && ` · ${c.note.replace(/^(PENDENTE|DISPONIVEL)\|/, "")}`}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-semibold tabular-nums">{brlCents(c.amount)}</span>
                  <Badge tone={c.status === "DISPONIVEL" ? "green" : c.status === "CONTESTADO" ? "red" : c.status === "PENDENTE" ? "amber" : "neutral"}>
                    {COMMISSION_STATUS_LABEL[c.status as CommissionStatus]}
                  </Badge>
                  {(c.status === "PENDENTE" || c.status === "DISPONIVEL") && (
                    <InlineForm action={contestAction.bind(null, c.id)} submit="Contestar" variant="danger" okText="Em análise.">
                      <Input name="reason" placeholder="Motivo" className="h-9 w-40" required />
                    </InlineForm>
                  )}
                  {c.status === "CONTESTADO" && (
                    <>
                      <ActionButton action={resolveContestAction.bind(null, c.id, "MANTER")} variant="primary">
                        Manter
                      </ActionButton>
                      <ActionButton action={resolveContestAction.bind(null, c.id, "CANCELAR")} variant="danger" confirm="Cancelar esta comissão?">
                        Cancelar
                      </ActionButton>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card className="p-5">
          <h2 className="font-semibold">Pessoas indicadas (cadastros)</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {m.referrals.map((r) => (
              <li key={r.id} className="flex justify-between gap-3 py-2">
                <span>
                  {r.referredUser.name} <span className="text-muted">· {r.referredUser.email}</span>
                </span>
                <span className="shrink-0 text-muted">{fullDate(r.createdAt)}</span>
              </li>
            ))}
            {m.referrals.length === 0 && <li className="py-2 text-muted">Nenhum cadastro.</li>}
          </ul>
          <h2 className="mt-6 font-semibold">Pedidos de Pix</h2>
          <ul className="mt-3 divide-y divide-line text-sm">
            {m.payouts.map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2">
                <span>
                  {fullDate(p.requestedAt)} · {brlCents(p.amount)}
                  {p.receipt && <span className="block text-xs text-muted">Comprovante: {p.receipt}</span>}
                </span>
                <Badge tone={p.status === "PAGO" ? "green" : p.status === "SOLICITADO" ? "amber" : "red"}>{PAYOUT_STATUS_LABEL[p.status as PayoutStatus]}</Badge>
              </li>
            ))}
            {m.payouts.length === 0 && <li className="py-2 text-muted">Nenhum pedido.</li>}
          </ul>
        </Card>
        <Card className="p-5">
          <h2 className="font-semibold">Extrato da carteira</h2>
          <ul className="mt-3 max-h-96 divide-y divide-line overflow-y-auto text-sm">
            {transactions.map((t) => (
              <li key={t.id} className="flex justify-between gap-3 py-2">
                <span>
                  {WALLET_TX_LABEL[t.type] ?? t.type} <span className="text-xs text-muted">({t.bucket})</span>
                  <span className="block text-xs text-muted">
                    {fullDate(t.createdAt)} · {t.description}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{t.amount === 0 ? "—" : `${t.amount > 0 ? "+" : "−"} ${brlCents(Math.abs(t.amount))}`}</span>
              </li>
            ))}
          </ul>
          <h2 className="mt-6 font-semibold">Histórico administrativo</h2>
          <ul className="mt-3 space-y-1 text-xs text-muted">
            {logs.map((l) => (
              <li key={l.id}>
                {fullDate(l.createdAt)} · {l.action}
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}

function Mini({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}
