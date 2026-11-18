import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { KitForm } from "@/components/admin/content-forms";
import { getKitFormOptions } from "@/lib/admin-options";

export const metadata: Metadata = { title: "Novo kit" };

export default function NewKitPage() {
  return (
    <div className="max-w-4xl">
      <PageHeader title="Novo kit" />
      <Suspense fallback={<Skeleton className="h-[700px]" />}>
        <Form />
      </Suspense>
    </div>
  );
}

async function Form() {
  await connection();
  await requireUser(["ADMIN"], "/admin/kits/novo");
  return <KitForm {...await getKitFormOptions()} />;
}
