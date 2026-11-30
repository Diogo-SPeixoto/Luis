import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import QRCode from "qrcode";
import { AlertTriangle, BadgeCheck, Camera, Compass, Gift, Leaf, MousePointerClick, PiggyBank, QrCode, Sparkles, Users, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getMemberDashboard, referralUrl, siteUrl, type MemberDashboard } from "@/lib/community/queries";
import { runCommunityMaintenance } from "@/lib/community/service";
import { formatBps, daysUntil, campaignBonusRaw } from "@/lib/community/calc";
import { convertCommissionAction, leaveCommunity, refreshCommunity, requestPayoutAction } from "@/actions/community";
import { getI18n } from "@/i18n/server";
import { fmt, type Locale } from "@/i18n/config";
import { dateRangeL, fullDateL, moneyL, brlL } from "@/i18n/format";
import type { Dictionary } from "@/i18n/dictionaries";
import { Badge, Card, Container, Skeleton } from "@/components/ui";
import { ActionButton } from "@/components/action-button";
import { CopyButton, CreatorForm, LinkBuilder, PixForm, Tabs } from "@/components/community/client";
import { cn } from "@/lib/format";

export const metadata: Metadata = { title: "Minha comunidade" };

export default function MyCommunityPage() {
  return (
    <Container className="max-w-6xl pt-8 sm:pt-10">
      <Suspense fallback={<Skeleton className="h-[700px]" />}>
        <Dashboard />
      </Suspense>
    </Container>
  );
}

const CATEGORY_ICON = { EXPLORADOR: Compass, EMBAIXADOR: BadgeCheck, CRIADOR: Camera } as Record<string, typeof Compass>;
const STATUS_TONE: Record<string, "neutral" | "green" | "amber" | "red" | "blue" | "clay"> = {
  PENDENTE: "amber",
  DISPONIVEL: "green",
  SOLICITADO: "blue",
  PAGO: "neutral",
  CONTESTADO: "red",
  CANCELADA: "neutral",
  CONVERTIDA: "clay",
  RECUSADO: "red",
};

async function Dashboard() {
  await connection();
  const user = await requireUser(undefined, "/minha-comunidade");
  await runCommunityMaintenance(); // libera comissões e vence bônus antes de mostrar os saldos
  const [{ t, locale }, data, base] = await Promise.all([getI18n(), getMemberDashboard(user.id), siteUrl()]);
  if (!data || data.member.status === "SAIU") redirect("/comunidade");

  const p = t.community.panel;
  const { member, stats, wallet, settings } = data;
  const now = new Date();
  const money = (c: number) => moneyL(c, locale);
  const homeUrl = referralUrl(base, member.code);
  const qrSvg = await QRCode.toString(referralUrl(base, member.code, "/", "qr"), { type: "svg", margin: 1, color: { dark: "#1f3c2f", light: "#ffffff" } });
  const qrDataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg)}`;
  const CatIcon = CATEGORY_ICON[member.category] ?? Compass;
  const expiring = wallet.bonusLots.filter((l) => daysUntil(l.expiresAt, now) <= 30);
  const available = data.commissions.filter((c) => c.status === "DISPONIVEL");

  return (
    <div className="space-y-10 pb-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">{t.community.name}</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight sm:text-3xl">{fmt(p.hello, { name: user.name.split(" ")[0] })}</h1>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone="green" className="px-3 py-1.5 text-sm">
              <CatIcon className="h-4 w-4" /> {t.community.category[member.category]}
            </Badge>
            {member.verifiedTraveler && (
              <Badge tone="clay" className="px-3 py-1.5 text-sm">
                <BadgeCheck className="h-4 w-4" /> {t.community.verified}
              </Badge>
            )}
            <span className="text-sm text-muted">{fmt(p.code, { code: member.code })}</span>
          </div>
        </div>
        <ActionButton action={refreshCommunity} variant="ghost">
          {p.runMaintenance}
        </ActionButton>
      </div>

      {member.status === "SUSPENSO" && (
        <p className="flex items-start gap-3 rounded-2xl bg-red-50 p-4 text-sm text-red-800 ring-1 ring-red-100">
          <AlertTriangle className="h-5 w-5 shrink-0" /> {t.community.suspended}
        </p>
      )}

      {expiring.map((l) => (
        <p key={l.id} className="flex items-start gap-3 rounded-2xl bg-amber-50 p-4 text-sm text-amber-900 ring-1 ring-amber-100">
          <AlertTriangle className="h-5 w-5 shrink-0" />
          {fmt(t.community.wallet.expiringAlert, { value: money(l.remaining), days: daysUntil(l.expiresAt, now), date: fullDateL(l.expiresAt, locale) })}
        </p>
      ))}

      {/* Resumo */}
      <section>
        <h2 className="text-lg font-semibold">{p.summary}</h2>
        <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
          <Stat icon={MousePointerClick} label={p.clicks} value={String(stats.clicks)} hint={stats.qrClicks ? `${stats.qrClicks} ${p.viaQr}` : undefined} />
          <Stat icon={Users} label={p.referred} value={String(stats.referred)} />
          <Stat icon={Compass} label={p.bookings} value={String(stats.bookings)} />
          <Stat icon={Leaf} label={p.completed} value={String(stats.completed)} />
          <Stat icon={Sparkles} label={p.generated} value={brlL(stats.generated, locale)} className="col-span-2 md:col-span-1" />
        </div>
      </section>

      {/* Carteira */}
      <Wallet3 data={data} t={t} locale={locale} />

      {/* Comissões disponíveis: Pix ou Créditos */}
      <section className="grid gap-6 lg:grid-cols-[1.3fr_1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">{t.community.wallet.availableList}</h2>
          {available.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{t.community.wallet.availableEmpty}</p>
          ) : (
            <>
              <ul className="mt-4 divide-y divide-line">
                {available.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold tabular-nums">{money(c.amount)}</p>
                      <p className="truncate text-xs text-muted">
                        {c.booking.property.title} · {dateRangeL(c.booking.checkIn, c.booking.checkOut, locale)}
                      </p>
                    </div>
                    <ActionButton
                      action={convertCommissionAction.bind(null, c.id)}
                      confirm={fmt(t.community.wallet.convertConfirm, { value: money(c.amount) })}
                    >
                      {t.community.wallet.convert}
                    </ActionButton>
                  </li>
                ))}
              </ul>
              <div className="mt-4 border-t border-line pt-4">
                <ActionButton
                  action={requestPayoutAction}
                  variant="accent"
                  size="md"
                  confirm={fmt(t.community.wallet.requestConfirm, { value: money(wallet.commission.available) })}
                >
                  {fmt(t.community.wallet.requestPix, { value: money(wallet.commission.available) })}
                </ActionButton>
                {settings.minPayoutCents > 0 && (
                  <p className="mt-2 text-xs text-muted">{fmt(t.community.wallet.minPayout, { value: money(settings.minPayoutCents) })}</p>
                )}
              </div>
            </>
          )}
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 font-semibold">{t.community.wallet.pix}</h2>
          <PixForm type={member.pixKeyType} pixKey={member.pixKey} />
          {data.payouts.length > 0 && (
            <div className="mt-6 border-t border-line pt-4">
              <h3 className="text-sm font-semibold">{t.community.wallet.payouts}</h3>
              <ul className="mt-2 space-y-2 text-sm">
                {data.payouts.map((po) => (
                  <li key={po.id} className="flex flex-wrap items-center justify-between gap-2">
                    <span>
                      {fullDateL(po.requestedAt, locale)} · <span className="font-semibold tabular-nums">{money(po.amount)}</span>
                      {po.receipt && <span className="block text-xs text-muted">{fmt(t.community.wallet.receipt, { r: po.receipt })}</span>}
                    </span>
                    <Badge tone={STATUS_TONE[po.status] ?? "neutral"}>{t.community.payoutStatus[po.status] ?? po.status}</Badge>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      </section>

      {/* Ferramentas */}
      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">{p.tools}</h2>
          <p className="mt-1 text-sm text-muted">{p.linkHint}</p>
          <div className="mt-4">
            <LinkBuilder
              base={base}
              code={member.code}
              targets={[
                { group: p.eligibleProps, items: data.properties.map((x) => ({ label: x.title, path: `/hospedagens/${x.slug}` })) },
                { group: p.eligibleExps, items: data.experiences.map((x) => ({ label: x.title, path: `/experiencias/${x.slug}` })) },
              ]}
            />
          </div>
        </Card>
        <Card className="flex flex-col items-center p-5 text-center sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <QrCode className="h-5 w-5 text-forest-600" /> {p.qr}
          </h2>
          {/* SVG gerado no servidor a partir do link (conteúdo confiável) */}
          <div className="mt-4 w-44 sm:w-52" dangerouslySetInnerHTML={{ __html: qrSvg }} aria-label={p.qr} role="img" />
          <p className="mt-3 text-xs text-muted">{p.qrHint}</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <a href={qrDataUrl} download={`nature-explore-${member.code}.svg`} className="rounded-xl border border-ink/80 px-4 py-2 text-sm font-semibold hover:bg-sand-100">
              {p.downloadQr}
            </a>
            <CopyButton text={homeUrl} label={p.copyLink} className="h-auto py-2" />
          </div>
        </Card>
      </section>

      {/* Campanhas ativas */}
      {data.campaigns.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Gift className="h-5 w-5 text-clay-600" /> {p.campaigns}
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {data.campaigns.map((c) => (
              <div key={c.id} className="rounded-2xl bg-clay-50 p-5 ring-1 ring-clay-100">
                <p className="font-semibold">{c.name}</p>
                <p className="mt-1 text-sm text-ink/80">{c.description}</p>
                <p className="mt-3 text-sm font-semibold text-clay-700">
                  {fmt(p.campaignBonus, {
                    value: c.bonusType === "FIXED" ? money(c.bonusValue) : `${formatBps(c.bonusValue)} (${money(campaignBonusRaw(c, 100_000))} / R$ 1.000)`,
                  })}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {fmt(p.campaignValidity, { days: c.bonusValidityDays })} · {fmt(p.campaignUntil, { date: fullDateL(c.endsAt, locale) })}
                </p>
                {c.conditions && <p className="mt-2 text-xs text-muted">{c.conditions}</p>}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Como funciona */}
      <section className="rounded-2xl bg-forest-800 p-6 text-white sm:p-8">
        <h2 className="text-lg font-semibold">{p.howItWorks}</h2>
        <ul className="mt-4 space-y-2.5 text-sm text-white/85">
          {p.howItems.map((item) => (
            <li key={item} className="flex gap-2.5">
              <Leaf className="mt-0.5 h-4 w-4 shrink-0 text-clay-400" />
              {fmt(item, { days: settings.attributionDays, rate: formatBps(settings.rateBps) })}
            </li>
          ))}
        </ul>
        {member.category === "EMBAIXADOR" && <p className="mt-4 text-sm text-white/70">{p.ambassadorPerks}</p>}
        <Link href="/comunidade/regulamento" className="mt-5 inline-block text-sm font-semibold underline">
          {p.regulation}
        </Link>
      </section>

      {/* Histórico */}
      <section>
        <h2 className="mb-4 text-lg font-semibold">{p.history}</h2>
        <History data={data} t={t} locale={locale} />
      </section>

      {/* Criador Parceiro e oportunidades */}
      <section className="grid gap-6 lg:grid-cols-2">
        <Card className="p-5 sm:p-6">
          <h2 className="flex items-center gap-2 font-semibold">
            <Camera className="h-5 w-5 text-clay-600" /> {p.creatorTitle}
          </h2>
          {member.creatorStatus ? (
            <p className="mt-3">
              <Badge tone={member.creatorStatus === "APROVADO" ? "green" : member.creatorStatus === "PENDENTE" ? "amber" : "neutral"} className="px-3 py-1.5 text-sm">
                {p.creatorStatus[member.creatorStatus]}
              </Badge>
            </p>
          ) : null}
          <p className="mt-3 text-sm leading-relaxed text-muted">{p.creatorText}</p>
          {(!member.creatorStatus || member.creatorStatus === "RECUSADO") && (
            <div className="mt-4">
              <CreatorForm />
            </div>
          )}
        </Card>
        <Card className="p-5 sm:p-6">
          <h2 className="font-semibold">{p.opportunities}</h2>
          {data.partnerships.length === 0 ? (
            <p className="mt-3 text-sm text-muted">{p.noOpportunities}</p>
          ) : (
            <ul className="mt-4 space-y-3">
              {data.partnerships.map((o) => (
                <li key={o.id} className="rounded-xl border border-line p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{o.title}</p>
                    <Badge tone="blue">{p.partnershipStatus[o.status] ?? o.status}</Badge>
                  </div>
                  <p className="mt-1 text-xs font-semibold uppercase tracking-wide text-clay-600">{p.partnershipKind[o.kind] ?? o.kind}</p>
                  {o.description && <p className="mt-1 text-sm text-muted">{o.description}</p>}
                  {o.value != null && <p className="mt-1 text-sm">{money(o.value)}</p>}
                </li>
              ))}
            </ul>
          )}
        </Card>
      </section>

      <div className="border-t border-line pt-6">
        <ActionButton action={leaveCommunity} variant="danger" confirm={p.leaveConfirm}>
          {p.leave}
        </ActionButton>
      </div>
    </div>
  );
}

function Stat({ icon: Icon, label, value, hint, className }: { icon: typeof Users; label: string; value: string; hint?: string; className?: string }) {
  return (
    <div className={cn("rounded-2xl border border-line bg-white p-4", className)}>
      <Icon className="h-5 w-5 text-forest-600" strokeWidth={1.7} />
      <p className="mt-2 text-xs text-muted">{label}</p>
      <p className="text-xl font-semibold tabular-nums sm:text-2xl">{value}</p>
      {hint && <p className="text-xs text-muted">{hint}</p>}
    </div>
  );
}

/** Os três saldos, sempre separados. O total mostra só o poder de compra (créditos + bônus). */
function Wallet3({ data, t, locale }: { data: MemberDashboard; t: Dictionary; locale: Locale }) {
  const w = t.community.wallet;
  const { wallet } = data;
  const money = (c: number) => moneyL(c, locale);
  const now = new Date();
  return (
    <section>
      <div className="flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Wallet className="h-5 w-5 text-forest-600" /> {w.title}
          </h2>
          <p className="text-sm text-muted">{w.intro}</p>
        </div>
        <p className="text-sm">
          {w.power}: <span className="text-lg font-semibold tabular-nums">{money(wallet.spendable)}</span>
        </p>
      </div>
      <div className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-line bg-white p-5">
          <p className="flex items-center gap-2 font-semibold">
            <PiggyBank className="h-5 w-5 text-forest-600" /> {w.cash}
          </p>
          <p className="mt-1 text-xs text-muted">{w.cashHint}</p>
          <dl className="mt-4 space-y-1.5 text-sm">
            <Row label={w.available} value={money(wallet.commission.available)} strong />
            <Row label={w.pending} value={money(wallet.commission.pending)} />
            <Row label={w.requested} value={money(wallet.commission.requested)} />
            <Row label={w.paid} value={money(wallet.commission.paid)} />
            {wallet.commission.contested > 0 && <Row label={w.contested} value={money(wallet.commission.contested)} />}
          </dl>
        </div>
        <div className="rounded-2xl bg-forest-50 p-5 ring-1 ring-forest-100">
          <p className="flex items-center gap-2 font-semibold text-forest-900">
            <Leaf className="h-5 w-5" /> {w.credits}
          </p>
          <p className="mt-1 text-xs text-forest-900/70">{w.creditsHint}</p>
          <p className="mt-4 text-3xl font-semibold tabular-nums text-forest-900">{money(wallet.credits)}</p>
          <p className="mt-2 text-xs text-forest-900/70">{w.useHint}</p>
        </div>
        <div className="rounded-2xl bg-clay-50 p-5 ring-1 ring-clay-100">
          <p className="flex items-center gap-2 font-semibold text-clay-700">
            <Gift className="h-5 w-5" /> {w.bonus}
          </p>
          <p className="mt-1 text-xs text-clay-700/80">{w.bonusHint}</p>
          <p className="mt-4 text-3xl font-semibold tabular-nums text-clay-700">{money(wallet.bonus)}</p>
          {wallet.bonusLots.length === 0 ? (
            <p className="mt-2 text-xs text-muted">{w.noBonus}</p>
          ) : (
            <ul className="mt-2 space-y-1 text-xs text-ink/75">
              {wallet.bonusLots.map((l) => (
                <li key={l.id}>
                  {fmt(w.expires, { value: money(l.remaining), date: fullDateL(l.expiresAt, locale) })} ·{" "}
                  {fmt(w.expiresIn, { days: daysUntil(l.expiresAt, now) })}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={cn("flex justify-between", strong ? "font-semibold" : "text-ink/75")}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

function History({ data, t, locale }: { data: MemberDashboard; t: Dictionary; locale: Locale }) {
  const p = t.community.panel;
  const money = (c: number) => moneyL(c, locale);
  const empty = (text: string) => <p className="rounded-2xl border border-dashed border-line px-5 py-8 text-center text-sm text-muted">{text}</p>;
  const list = (children: React.ReactNode) => <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">{children}</ul>;
  return (
    <Tabs
      tabs={[
        {
          key: "referrals",
          label: p.tabs.referrals,
          content: data.referrals.length
            ? list(
                data.referrals.map((r) => (
                  <li key={r.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="font-medium">{r.name}</span>
                    <span className="text-muted">{fmt(p.signedUp, { date: fullDateL(r.createdAt, locale) })}</span>
                  </li>
                )),
              )
            : empty(p.noReferrals),
        },
        {
          key: "bookings",
          label: p.tabs.bookings,
          content: data.commissions.length
            ? list(
                data.commissions.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="font-medium">{c.booking.property.title}</span> · {c.guestName}
                      <span className="block text-xs text-muted">
                        {fmt(p.stay, { range: dateRangeL(c.booking.checkIn, c.booking.checkOut, locale) })} ·{" "}
                        {fmt(p.bookingValue, { value: brlL(c.booking.totalPrice, locale) })}
                      </span>
                    </span>
                    <Badge tone={c.booking.status === "CONFIRMADA" ? "green" : c.booking.status === "PENDENTE" ? "amber" : "neutral"}>
                      {t.bookingStatus[c.booking.status] ?? c.booking.status}
                    </Badge>
                  </li>
                )),
              )
            : empty(p.noBookings),
        },
        {
          key: "commissions",
          label: p.tabs.commissions,
          content: data.commissions.length
            ? list(
                data.commissions.map((c) => (
                  <li key={c.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="font-semibold tabular-nums">{money(c.amount)}</span>{" "}
                      <span className="text-muted">
                        ({formatBps(c.rateBps)} × {money(c.baseAmount)})
                      </span>
                      <span className="block text-xs text-muted">
                        {c.booking.property.title} · {fullDateL(c.createdAt, locale)}
                        {c.campaign && ` · ${c.campaign.name}`}
                        {c.bonusLots.map((b) => ` · + ${money(b.amount)} ${t.community.bucket.BONUS}`)}
                      </span>
                    </span>
                    <Badge tone={STATUS_TONE[c.status] ?? "neutral"}>{t.community.status[c.status] ?? c.status}</Badge>
                  </li>
                )),
              )
            : empty(p.noCommissions),
        },
        {
          key: "wallet",
          label: p.tabs.wallet,
          content: data.transactions.length
            ? list(
                data.transactions.map((tx) => (
                  <li key={tx.id} className="flex items-center justify-between gap-3 px-4 py-3 text-sm">
                    <span className="min-w-0">
                      <span className="font-medium">{t.community.txType[tx.type] ?? tx.type}</span>
                      <span className="block text-xs text-muted">
                        {t.community.bucket[tx.bucket]} · {fullDateL(tx.createdAt, locale)}
                      </span>
                    </span>
                    <span className={cn("shrink-0 font-semibold tabular-nums", tx.amount > 0 ? "text-forest-700" : tx.amount < 0 ? "text-ink" : "text-muted")}>
                      {tx.amount > 0 ? "+ " : tx.amount < 0 ? "− " : ""}
                      {money(Math.abs(tx.amount))}
                    </span>
                  </li>
                )),
              )
            : empty(p.noWallet),
        },
      ]}
    />
  );
}
