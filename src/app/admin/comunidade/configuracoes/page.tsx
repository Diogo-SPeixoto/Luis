import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getCommunitySettings } from "@/lib/community/settings";
import { propertyEligibilityAction } from "@/actions/community-admin";
import { brl } from "@/lib/format";
import { Badge, Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/action-button";
import { SettingsForm } from "@/components/admin/community-forms";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Regras da Comunidade" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader title="Regras e elegibilidade" subtitle="Comissão, janela de atribuição, base de cálculo e quais hospedagens participam." />
      <CommunityAdminNav active="configuracoes" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Content />
      </Suspense>
    </>
  );
}

async function Content() {
  await connection();
  await requireUser(["ADMIN"], "/admin/comunidade/configuracoes");
  const [settings, properties] = await Promise.all([
    getCommunitySettings(),
    db.property.findMany({
      select: { id: true, title: true, status: true, pricePerNight: true, referralEligible: true, walletEligible: true },
      orderBy: { title: "asc" },
    }),
  ]);
  return (
    <div className="grid gap-6 xl:grid-cols-[1fr_1.1fr]">
      <Card className="h-fit p-5 sm:p-6">
        <h2 className="mb-4 font-semibold">Regras comerciais</h2>
        <SettingsForm settings={settings} />
      </Card>
      <Card className="overflow-hidden">
        <div className="p-5">
          <h2 className="font-semibold">Hospedagens</h2>
          <p className="text-sm text-muted">“Gera comissão”: reservas indicadas desta casa geram comissão. “Aceita carteira”: hóspedes podem usar Créditos e Bônus Nature.</p>
        </div>
        <ul className="divide-y divide-line border-t border-line">
          {properties.map((p) => (
            <li key={p.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-medium">{p.title}</p>
                <p className="text-xs text-muted">
                  {brl(p.pricePerNight)}/noite · {p.status}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={p.referralEligible ? "green" : "neutral"}>{p.referralEligible ? "Gera comissão" : "Sem comissão"}</Badge>
                <ActionButton action={propertyEligibilityAction.bind(null, p.id, "referralEligible", !p.referralEligible)} variant="ghost">
                  {p.referralEligible ? "Desativar" : "Ativar"}
                </ActionButton>
                <Badge tone={p.walletEligible ? "green" : "neutral"}>{p.walletEligible ? "Aceita carteira" : "Não aceita carteira"}</Badge>
                <ActionButton action={propertyEligibilityAction.bind(null, p.id, "walletEligible", !p.walletEligible)} variant="ghost">
                  {p.walletEligible ? "Desativar" : "Ativar"}
                </ActionButton>
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
