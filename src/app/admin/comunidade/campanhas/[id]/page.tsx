import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCampaignMetrics } from "@/lib/community/admin-queries";
import { toCampaignRule } from "@/lib/community/service";
import { brlCents } from "@/lib/community/calc";
import { CAMPAIGN_STATUS_LABEL, CAMPAIGN_STATUSES } from "@/lib/community/constants";
import { campaignStatusAction } from "@/actions/community-admin";
import { Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/action-button";
import { CampaignForm } from "@/components/admin/community-forms";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Campanha" };

type Params = Promise<{ id: string }>;

export default function CampaignPage({ params }: { params: Params }) {
  return (
    <>
      <CommunityAdminNav active="campanhas" />
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Campaign params={params} />
      </Suspense>
    </>
  );
}

async function Campaign({ params }: { params: Params }) {
  await connection();
  await requireUser(["ADMIN"]);
  const { id } = await params;
  const c = await db.campaign.findUnique({ where: { id } });
  if (!c) notFound();
  const [m, properties] = await Promise.all([
    getCampaignMetrics(c.id),
    db.property.findMany({ where: { status: "PUBLICADO" }, select: { id: true, title: true }, orderBy: { title: "asc" } }),
  ]);
  const rule = toCampaignRule(c);
  const kpis: [string, string][] = [
    ["Reservas indicadas (concluídas / total)", `${m.completed} / ${m.bookings}`],
    ["Receita gerada", brlCents(m.revenueCents)],
    ["Bônus emitido", `${brlCents(m.granted)} em ${m.lots} lote(s)`],
    ["Bônus usado / vencido / em aberto", `${brlCents(m.used)} / ${brlCents(m.expired)} / ${brlCents(m.open)}`],
    ["Comissões das reservas", brlCents(m.commissionCost)],
    ["Custo total (bônus + comissões)", brlCents(m.cost)],
    ["Orçamento restante", c.budget ? brlCents(Math.max(0, c.budget - m.granted)) : "sem limite"],
    ["Retorno (receita ÷ custo)", m.roi == null ? "—" : `${m.roi.toFixed(1).replace(".", ",")}x`],
  ];

  return (
    <>
      <PageHeader
        title={c.name}
        subtitle={`Status: ${CAMPAIGN_STATUS_LABEL[c.status as keyof typeof CAMPAIGN_STATUS_LABEL]}`}
        action={
          <div className="flex flex-wrap gap-2">
            {CAMPAIGN_STATUSES.filter((s) => s !== c.status).map((s) => (
              <ActionButton
                key={s}
                action={campaignStatusAction.bind(null, c.id, s)}
                variant={s === "ENCERRADA" ? "danger" : "outline"}
                confirm={s === "ENCERRADA" ? "Encerrar a campanha? Bônus já concedidos continuam válidos." : undefined}
              >
                {s === "ATIVA" ? "Ativar" : s === "PAUSADA" ? "Pausar" : "Encerrar"}
              </ActionButton>
            ))}
          </div>
        }
      />
      <div className="mb-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(([label, value]) => (
          <div key={label} className="rounded-2xl border border-line bg-white p-4">
            <p className="text-xs text-muted">{label}</p>
            <p className="mt-1 text-lg font-semibold">{value}</p>
          </div>
        ))}
      </div>
      <Card className="max-w-3xl p-5 sm:p-6">
        <CampaignForm
          properties={properties}
          campaign={{
            id: c.id,
            name: c.name,
            description: c.description,
            conditions: c.conditions,
            audience: rule.audience,
            propertyIds: rule.propertyIds,
            bonusType: c.bonusType,
            bonusValue: c.bonusValue,
            minEligibleAmount: c.minEligibleAmount,
            startsAt: c.startsAt,
            endsAt: c.endsAt,
            bonusValidityDays: c.bonusValidityDays,
            budget: c.budget,
            perMemberCap: c.perMemberCap,
            status: c.status,
          }}
        />
      </Card>
    </>
  );
}
