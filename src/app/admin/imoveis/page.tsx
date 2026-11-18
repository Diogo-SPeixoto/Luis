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

export const metadata: Metadata = { title: "Hospedagens" };

export default function AdminPropertiesPage() {
  return (
    <>
      <PageHeader
        title="Hospedagens"
        subtitle="Cadastro completo de casas, pousadas e hotéis."
        action={
          <ButtonLink href="/admin/imoveis/novo" size="sm">
            Nova hospedagem
          </ButtonLink>
        }
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Table />
      </Suspense>
    </>
  );
}

async function Table() {
  await connection();
  await requireUser(["ADMIN"], "/admin/imoveis");
  const properties = await db.property.findMany({
    include: {
      images: { orderBy: { position: "asc" }, take: 1 },
      owner: { select: { name: true } },
      type: { select: { name: true } },
      _count: { select: { bookings: true, views: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[760px] text-sm">
        <thead className="border-b border-line text-left text-xs uppercase tracking-wider text-muted">
          <tr>
            <th className="px-5 py-3 font-semibold">Hospedagem</th>
            <th className="px-3 py-3 font-semibold">Proprietário</th>
            <th className="px-3 py-3 text-right font-semibold">Noite</th>
            <th className="px-3 py-3 text-right font-semibold">Visualizações</th>
            <th className="px-3 py-3 text-right font-semibold">Reservas</th>
            <th className="px-5 py-3 font-semibold">Etapa</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {properties.map((p) => (
            <tr key={p.id} className="hover:bg-sand-50">
              <td className="px-5 py-3">
                <Link href={`/admin/imoveis/${p.id}`} className="flex items-center gap-3">
                  <span className="relative h-11 w-14 shrink-0 overflow-hidden rounded-lg bg-sand-100">
                    {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="56px" className="object-cover" />}
                  </span>
                  <span>
                    <span className="block font-semibold hover:underline">{p.title}</span>
                    <span className="text-xs text-muted">{p.type.name}</span>
                  </span>
                </Link>
              </td>
              <td className="px-3 py-3 text-ink/80">{p.owner?.name ?? <span className="text-muted">—</span>}</td>
              <td className="px-3 py-3 text-right tabular-nums">{brl(p.pricePerNight)}</td>
              <td className="px-3 py-3 text-right tabular-nums">{p._count.views.toLocaleString("pt-BR")}</td>
              <td className="px-3 py-3 text-right tabular-nums">{p._count.bookings}</td>
              <td className="px-5 py-3">
                <PropertyStatusBadge status={p.status} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
