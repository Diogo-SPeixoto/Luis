import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brl, plural } from "@/lib/format";
import { ButtonLink, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { PropertyStatusBadge } from "@/components/status-badges";

export const metadata: Metadata = { title: "Kits" };

export default function AdminKitsPage() {
  return (
    <>
      <PageHeader
        title="Kits de experiências"
        subtitle="Roteiros prontos que combinam várias experiências com preço fechado."
        action={
          <ButtonLink href="/admin/kits/novo" size="sm">
            Novo kit
          </ButtonLink>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Grid />
      </Suspense>
    </>
  );
}

async function Grid() {
  await connection();
  await requireUser(["ADMIN"], "/admin/kits");
  const kits = await db.experienceKit.findMany({
    include: { items: { include: { experience: { select: { title: true } } } }, property: { select: { title: true } } },
    orderBy: { createdAt: "asc" },
  });
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {kits.map((k) => (
        <Link key={k.id} href={`/admin/kits/${k.id}`} className="flex gap-4 rounded-2xl border border-line bg-white p-3 transition-shadow hover:shadow-md">
          <span className="relative h-24 w-28 shrink-0 overflow-hidden rounded-xl">
            <Image src={k.imageUrl} alt="" fill sizes="112px" className="object-cover" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="flex items-start justify-between gap-2">
              <span className="font-semibold">{k.title}</span>
              <PropertyStatusBadge status={k.status} />
            </span>
            <span className="block text-xs text-muted">
              {plural(k.days, "dia", "dias")} · {brl(k.price)} · {k.property ? `exclusivo: ${k.property.title}` : "qualquer hospedagem"}
            </span>
            <span className="mt-2 block truncate text-sm text-ink/75">{k.items.map((i) => i.experience.title).join(" · ")}</span>
          </span>
        </Link>
      ))}
    </div>
  );
}
