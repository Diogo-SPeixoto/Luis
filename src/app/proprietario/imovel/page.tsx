import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { Check, Circle } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { CURATION_STEPS, type Curation } from "@/lib/constants";
import { brl, parseJsonArray, parseJsonObject, plural } from "@/lib/format";
import { Card, EmptyState, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { PropertyStatusBadge } from "@/components/status-badges";
import { SuggestForm } from "@/components/dashboard/suggest-form";

export const metadata: Metadata = { title: "Meus imóveis" };

export default function OwnerPropertiesPage() {
  return (
    <>
      <PageHeader
        title="Meus imóveis"
        subtitle="Os dados publicados são editados pela equipe de curadoria. Quer mudar algo? Envie uma sugestão."
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <List />
      </Suspense>
    </>
  );
}

async function List() {
  await connection();
  const user = await requireUser(["OWNER", "ADMIN"], "/proprietario/imovel");
  const properties = await db.property.findMany({
    where: { ownerId: user.id },
    include: { images: { orderBy: { position: "asc" }, take: 1 }, city: true, type: true },
    orderBy: { createdAt: "asc" },
  });
  if (properties.length === 0) return <EmptyState title="Nenhum imóvel vinculado à sua conta" />;

  return (
    <div className="space-y-6">
      {properties.map((p) => {
        const cur = parseJsonObject<Curation>(p.curation, {});
        return (
          <Card key={p.id} className="overflow-hidden">
            <div className="grid lg:grid-cols-[280px_1fr]">
              <div className="relative aspect-[4/3] lg:aspect-auto">
                {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="280px" className="object-cover" />}
              </div>
              <div className="p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-semibold">{p.title}</h2>
                    <p className="text-sm text-muted">
                      {p.type.name} · {p.city.name} · {plural(p.maxGuests, "hóspede", "hóspedes")} ·{" "}
                      {brl(p.pricePerNight)}/noite
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <PropertyStatusBadge status={p.status} />
                    <Link href={`/hospedagens/${p.slug}`} className="text-sm font-semibold underline">
                      Ver página
                    </Link>
                  </div>
                </div>

                <div className="mt-6 grid gap-6 md:grid-cols-2">
                  <div>
                    <h3 className="text-sm font-semibold">Etapas da curadoria</h3>
                    <ul className="mt-3 space-y-2">
                      {CURATION_STEPS.map((s) => (
                        <li key={s.key} className="flex items-center gap-2 text-sm">
                          {cur[s.key] ? (
                            <Check className="h-4 w-4 text-forest-600" />
                          ) : (
                            <Circle className="h-4 w-4 text-line" />
                          )}
                          <span className={cur[s.key] ? "" : "text-muted"}>{s.label}</span>
                        </li>
                      ))}
                    </ul>
                    <p className="mt-4 text-sm text-muted">
                      {parseJsonArray(p.amenities).length} comodidades · {parseJsonArray(p.sustainability).length} práticas sustentáveis
                    </p>
                  </div>
                  <div>
                    <h3 className="mb-3 text-sm font-semibold">Sugerir alteração</h3>
                    <SuggestForm propertyId={p.id} />
                  </div>
                </div>
              </div>
            </div>
          </Card>
        );
      })}
    </div>
  );
}
