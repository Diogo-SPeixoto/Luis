import { parseJsonArray } from "@/lib/format";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { KitForm } from "@/components/admin/content-forms";
import { getKitFormOptions } from "@/lib/admin-options";

export const metadata: Metadata = { title: "Editar kit" };

type Params = Promise<{ id: string }>;

export default function EditKitPage({ params }: { params: Params }) {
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
  await requireUser(["ADMIN"], "/admin/kits");
  const { id } = await params;
  const [kit, options] = await Promise.all([
    db.experienceKit.findUnique({ where: { id }, include: { items: { select: { experienceId: true, day: true } } } }),
    getKitFormOptions(),
  ]);
  if (!kit) notFound();
  return (
    <>
      <PageHeader title={kit.title} />
      <KitForm kit={{ ...kit, gallery: parseJsonArray(kit.gallery) }} {...options} />
    </>
  );
}
