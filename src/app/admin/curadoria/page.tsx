import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { setPropertyStatus } from "@/actions/properties";
import { CURATION_STEPS, PROPERTY_STATUSES, PROPERTY_STATUS_LABEL, type Curation, type PropertyStatus } from "@/lib/constants";
import { parseJsonObject } from "@/lib/format";
import { ButtonLink, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/action-button";

export const metadata: Metadata = { title: "Curadoria" };

const NEXT: Record<PropertyStatus, { to: PropertyStatus; label: string }[]> = {
  RASCUNHO: [{ to: "EM_CURADORIA", label: "Iniciar curadoria" }],
  EM_CURADORIA: [
    { to: "PUBLICADO", label: "Publicar" },
    { to: "RASCUNHO", label: "Voltar" },
  ],
  PUBLICADO: [{ to: "PAUSADO", label: "Pausar" }],
  PAUSADO: [{ to: "PUBLICADO", label: "Republicar" }],
};

export default function CurationPage() {
  return (
    <>
      <PageHeader
        title="Curadoria"
        subtitle="Visita, fotos, vídeo, redes sociais e práticas sustentáveis: cada hospedagem passa por aqui antes de ir ao ar."
        action={
          <ButtonLink href="/admin/imoveis/novo" size="sm">
            Nova hospedagem
          </ButtonLink>
        }
      />
      <Suspense fallback={<Skeleton className="h-[500px]" />}>
        <Board />
      </Suspense>
    </>
  );
}

async function Board() {
  await connection();
  await requireUser(["ADMIN"], "/admin/curadoria");
  const properties = await db.property.findMany({
    include: { images: { orderBy: { position: "asc" }, take: 1 }, owner: { select: { name: true } } },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="scrollbar-none -mx-4 flex gap-4 overflow-x-auto px-4 pb-4 sm:mx-0 sm:px-0 xl:grid xl:grid-cols-4">
      {PROPERTY_STATUSES.map((status) => {
        const column = properties.filter((p) => p.status === status);
        return (
          <section key={status} className="w-[290px] shrink-0 rounded-2xl bg-sand-100/70 p-3 xl:w-auto">
            <h2 className="mb-3 flex items-center justify-between px-1 text-sm font-semibold">
              {PROPERTY_STATUS_LABEL[status]}
              <span className="rounded-full bg-white px-2 py-0.5 text-xs text-muted">{column.length}</span>
            </h2>
            <div className="space-y-3">
              {column.map((p) => {
                const cur = parseJsonObject<Curation>(p.curation, {});
                const done = CURATION_STEPS.filter((s) => cur[s.key]).length;
                return (
                  <article key={p.id} className="overflow-hidden rounded-xl border border-line bg-white">
                    <Link href={`/admin/imoveis/${p.id}`} className="block">
                      <div className="relative aspect-[16/9] bg-sand-100">
                        {p.images[0] && <Image src={p.images[0].url} alt="" fill sizes="300px" className="object-cover" />}
                      </div>
                      <div className="p-3">
                        <p className="font-semibold leading-snug hover:underline">{p.title}</p>
                        <p className="text-xs text-muted">{p.owner?.name ?? "Sem proprietário"}</p>
                        <div className="mt-3 flex gap-1" aria-label={`${done} de ${CURATION_STEPS.length} etapas`}>
                          {CURATION_STEPS.map((s) => (
                            <span key={s.key} title={s.label} className={`h-1.5 flex-1 rounded-full ${cur[s.key] ? "bg-forest-600" : "bg-sand-200"}`} />
                          ))}
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {done}/{CURATION_STEPS.length} etapas
                        </p>
                        {p.curationNotes && <p className="mt-2 line-clamp-2 text-xs text-ink/70">{p.curationNotes}</p>}
                      </div>
                    </Link>
                    <div className="flex flex-wrap gap-2 border-t border-line p-3">
                      {NEXT[status as PropertyStatus].map((n) => (
                        <ActionButton
                          key={n.to}
                          action={setPropertyStatus.bind(null, p.id, n.to)}
                          variant={n.to === "PUBLICADO" ? "primary" : "outline"}
                        >
                          {n.label}
                        </ActionButton>
                      ))}
                    </div>
                  </article>
                );
              })}
              {column.length === 0 && <p className="px-1 py-6 text-center text-xs text-muted">Nada aqui</p>}
            </div>
          </section>
        );
      })}
    </div>
  );
}
