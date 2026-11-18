import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { connection } from "next/server";
import { ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { deleteProperty, setPropertyStatus } from "@/actions/properties";
import { type Curation } from "@/lib/constants";
import { parseJsonArray, parseJsonObject } from "@/lib/format";
import { parseRooms } from "@/lib/rooms";
import { Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { PropertyForm } from "@/components/admin/property-form";
import { CurationForm } from "@/components/admin/curation-form";
import { ActionButton } from "@/components/action-button";
import { PropertyStatusBadge } from "@/components/status-badges";

export const metadata: Metadata = { title: "Editar hospedagem" };

type Params = Promise<{ id: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function EditPropertyPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<Skeleton className="h-[800px]" />}>
      <Editor params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Editor({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  await connection();
  await requireUser(["ADMIN"], "/admin/imoveis");
  const [{ id }, sp] = await Promise.all([params, searchParams]);
  const [property, cities, owners, types] = await Promise.all([
    db.property.findUnique({ where: { id }, include: { images: { orderBy: { position: "asc" } } } }),
    db.city.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.user.findMany({ where: { role: "OWNER" }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    db.category.findMany({ where: { kind: "HOSPEDAGEM" }, select: { id: true, name: true }, orderBy: [{ position: "asc" }, { name: "asc" }] }),
  ]);
  if (!property) notFound();

  return (
    <>
      <PageHeader
        title={property.title}
        subtitle={sp.criado ? "Hospedagem cadastrada. Agora siga o checklist da curadoria." : "Edite os dados publicados e acompanhe a curadoria."}
        action={
          <Link href={`/hospedagens/${property.slug}`} target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold underline">
            Ver página <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <div className="min-w-0">
          <PropertyForm
            property={{
              ...property,
              amenities: parseJsonArray(property.amenities),
              sustainability: parseJsonArray(property.sustainability),
              rooms: parseRooms(property.rooms),
            }}
            cities={cities}
            owners={owners}
            types={types}
          />
        </div>
        <aside className="space-y-6">
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-semibold">Curadoria</h2>
              <PropertyStatusBadge status={property.status} />
            </div>
            <div className="mt-4">
              <CurationForm propertyId={property.id} curation={parseJsonObject<Curation>(property.curation, {})} notes={property.curationNotes} />
            </div>
            <div className="mt-5 flex flex-wrap gap-2 border-t border-line pt-4">
              {property.status !== "PUBLICADO" && (
                <ActionButton action={setPropertyStatus.bind(null, property.id, "PUBLICADO")} variant="primary">
                  Publicar
                </ActionButton>
              )}
              {property.status === "RASCUNHO" && (
                <ActionButton action={setPropertyStatus.bind(null, property.id, "EM_CURADORIA")}>Iniciar curadoria</ActionButton>
              )}
              {property.status === "PUBLICADO" && (
                <ActionButton action={setPropertyStatus.bind(null, property.id, "PAUSADO")}>Pausar</ActionButton>
              )}
            </div>
          </Card>
          <Card className="p-5">
            <h2 className="font-semibold">Zona de perigo</h2>
            <p className="mt-1 text-sm text-muted">Só é possível excluir hospedagens sem reservas.</p>
            <div className="mt-3">
              <ActionButton action={deleteProperty.bind(null, property.id)} variant="danger" confirm="Excluir esta hospedagem? Não dá para desfazer.">
                Excluir hospedagem
              </ActionButton>
            </div>
          </Card>
        </aside>
      </div>
    </>
  );
}
