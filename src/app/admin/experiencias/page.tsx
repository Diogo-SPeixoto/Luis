import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { brl } from "@/lib/format";
import { ButtonLink, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { PropertyStatusBadge } from "@/components/status-badges";

export const metadata: Metadata = { title: "Experiências" };

export default function AdminExperiencesPage() {
  return (
    <>
      <PageHeader
        title="Experiências"
        subtitle="Atividades com parceiros locais que o hóspede pode adicionar à reserva."
        action={
          <ButtonLink href="/admin/experiencias/novo" size="sm">
            Nova experiência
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
  await requireUser(["ADMIN"], "/admin/experiencias");
  const experiences = await db.experience.findMany({ include: { _count: { select: { bookingItems: true } }, category: { select: { name: true } } }, orderBy: { createdAt: "asc" } });
  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {experiences.map((e) => (
        <Link key={e.id} href={`/admin/experiencias/${e.id}`} className="flex gap-4 rounded-2xl border border-line bg-white p-3 transition-shadow hover:shadow-md">
          <span className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl">
            <Image src={e.imageUrl} alt="" fill sizes="96px" className="object-cover" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-semibold">{e.title}</span>
            <span className="block text-xs text-muted">
              {e.category.name} · {brl(e.pricePerPerson)}/pessoa
            </span>
            <span className="mt-2 flex items-center gap-2">
              <PropertyStatusBadge status={e.status} />
              <span className="text-xs text-muted">{e._count.bookingItems} vendas</span>
            </span>
          </span>
        </Link>
      ))}
    </div>
  );
}
