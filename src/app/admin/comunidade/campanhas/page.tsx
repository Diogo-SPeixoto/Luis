import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCampaignMetrics } from "@/lib/community/admin-queries";
import { brlCents, formatBps } from "@/lib/community/calc";
import { CAMPAIGN_STATUS_LABEL, type CampaignStatus } from "@/lib/community/constants";
import { fullDate } from "@/lib/format";
import { Badge, ButtonLink, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Campanhas" };

export default function CampaignsPage() {
  return (
    <>
      <PageHeader
        title="Campanhas"
        subtitle="Bônus Nature promocionais: taxa, público, hospedagens, vigência, validade e orçamento."
        action={
          <ButtonLink href="/admin/comunidade/campanhas/nova" size="sm">
            Nova campanha
          </ButtonLink>
        }
      />
      <CommunityAdminNav active="campanhas" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  await connection();
  await requireUser(["ADMIN"], "/admin/comunidade/campanhas");
  const campaigns = await db.campaign.findMany({ orderBy: [{ status: "asc" }, { endsAt: "desc" }] });
  if (campaigns.length === 0) {
    return <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">Nenhuma campanha criada.</p>;
  }
  const metrics = await Promise.all(campaigns.map((c) => getCampaignMetrics(c.id)));
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {campaigns.map((c, i) => {
        const m = metrics[i];
        return (
          <Link key={c.id} href={`/admin/comunidade/campanhas/${c.id}`} className="rounded-2xl border border-line bg-white p-5 transition-shadow hover:shadow-md">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold">{c.name}</p>
                <p className="text-sm text-muted">
                  {fullDate(c.startsAt)} – {fullDate(c.endsAt)} · bônus {c.bonusType === "FIXED" ? brlCents(c.bonusValue) : formatBps(c.bonusValue)} · validade{" "}
                  {c.bonusValidityDays} dias
                </p>
              </div>
              <Badge tone={c.status === "ATIVA" ? "green" : c.status === "PAUSADA" ? "amber" : "neutral"}>{CAMPAIGN_STATUS_LABEL[c.status as CampaignStatus]}</Badge>
            </div>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-muted">Reservas</dt>
                <dd className="font-semibold">{m.completed} / {m.bookings}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Bônus emitido</dt>
                <dd className="font-semibold">{brlCents(m.granted)}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Orçamento</dt>
                <dd className="font-semibold">{c.budget ? brlCents(c.budget) : "sem limite"}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">Receita / custo</dt>
                <dd className="font-semibold">{m.roi == null ? "—" : `${m.roi.toFixed(1).replace(".", ",")}x`}</dd>
              </div>
            </dl>
          </Link>
        );
      })}
    </div>
  );
}
