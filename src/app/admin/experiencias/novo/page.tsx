import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ExperienceForm } from "@/components/admin/content-forms";

export const metadata: Metadata = { title: "Nova experiência" };

export default function NewExperiencePage() {
  return (
    <div className="max-w-4xl">
      <PageHeader title="Nova experiência" />
      <Suspense fallback={<Skeleton className="h-[700px]" />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await connection();
  await requireUser(["ADMIN"], "/admin/experiencias/novo");
  const [cities, categories] = await Promise.all([
    db.city.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.category.findMany({ where: { kind: "EXPERIENCIA" }, select: { id: true, name: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
  ]);
  return <ExperienceForm cities={cities} categories={categories} />;
}
