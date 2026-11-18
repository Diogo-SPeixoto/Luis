import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { parseJsonArray } from "@/lib/format";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ExperienceForm } from "@/components/admin/content-forms";

export const metadata: Metadata = { title: "Editar experiência" };

type Params = Promise<{ id: string }>;

export default function EditExperiencePage({ params }: { params: Params }) {
  return (
    <div className="max-w-4xl">
      <Suspense fallback={<Skeleton className="h-[700px]" />}>
        <Form params={params} />
      </Suspense>
    </div>
  );
}

async function Form({ params }: { params: Params }) {
  await connection();
  await requireUser(["ADMIN"], "/admin/experiencias");
  const { id } = await params;
  const [experience, cities, categories] = await Promise.all([
    db.experience.findUnique({ where: { id } }),
    db.city.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.category.findMany({ where: { kind: "EXPERIENCIA" }, select: { id: true, name: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
  ]);
  if (!experience) notFound();
  return (
    <>
      <PageHeader title={experience.title} />
      <ExperienceForm
        experience={{ ...experience, includes: parseJsonArray(experience.includes), gallery: parseJsonArray(experience.gallery) }}
        cities={cities}
        categories={categories}
      />
    </>
  );
}
