import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { CampaignForm } from "@/components/admin/community-forms";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Nova campanha" };

export default function NewCampaignPage() {
  return (
    <>
      <PageHeader title="Nova campanha" subtitle="Exemplo inicial: 3% do valor elegível em Bônus Nature, com validade de 180 dias." />
      <CommunityAdminNav active="campanhas" />
      <Card className="max-w-3xl p-5 sm:p-6">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Form />
        </Suspense>
      </Card>
    </>
  );
}

async function Form() {
  await connection();
  await requireUser(["ADMIN"], "/admin/comunidade/campanhas/nova");
  const properties = await db.property.findMany({ where: { status: "PUBLICADO" }, select: { id: true, title: true }, orderBy: { title: "asc" } });
  return <CampaignForm properties={properties} />;
}
