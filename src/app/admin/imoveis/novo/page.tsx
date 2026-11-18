import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { PropertyForm } from "@/components/admin/property-form";

export const metadata: Metadata = { title: "Nova hospedagem" };

export default function NewPropertyPage() {
  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Nova hospedagem"
        subtitle="Comece como rascunho. Depois da visita, das fotos e do vídeo, publique pela curadoria."
      />
      <Suspense fallback={<Skeleton className="h-[800px]" />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await connection();
  await requireUser(["ADMIN"], "/admin/imoveis/novo");
  const [cities, owners, types] = await Promise.all([
    db.city.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.user.findMany({ where: { role: "OWNER" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.category.findMany({ where: { kind: "HOSPEDAGEM" }, select: { id: true, name: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
  ]);
  return <PropertyForm cities={cities} owners={owners} types={types} />;
}
