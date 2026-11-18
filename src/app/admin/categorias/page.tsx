import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowDown, ArrowUp } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { categoryIcon } from "@/lib/icons";
import { deleteCategory, moveCategory } from "@/actions/site";
import { plural } from "@/lib/format";
import { Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/action-button";
import { CategoryForm } from "@/components/admin/site-forms";

export const metadata: Metadata = { title: "Categorias" };

export default function CategoriesPage() {
  return (
    <>
      <PageHeader
        title="Categorias"
        subtitle="Crie novos tipos de hospedagem (chalé, motorhome, glamping…) e novas categorias de experiência (mergulho, rapel, cavalgada…). Elas aparecem nos filtros do site e nos formulários."
      />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Lists />
      </Suspense>
    </>
  );
}

async function Lists() {
  await connection();
  await requireUser(["ADMIN"], "/admin/categorias");
  const categories = await db.category.findMany({
    include: { _count: { select: { properties: true, experiences: true } } },
    orderBy: [{ position: "asc" }, { name: "asc" }],
  });
  return (
    <div className="grid gap-6 xl:grid-cols-2">
      <Section
        title="Tipos de hospedagem"
        hint="O plural aparece nos atalhos da página inicial."
        kind="HOSPEDAGEM"
        items={categories.filter((c) => c.kind === "HOSPEDAGEM").map((c) => ({ ...c, count: c._count.properties }))}
        unit={["hospedagem", "hospedagens"]}
      />
      <Section
        title="Categorias de experiência"
        hint="Aparecem como filtros na página de experiências."
        kind="EXPERIENCIA"
        items={categories.filter((c) => c.kind === "EXPERIENCIA").map((c) => ({ ...c, count: c._count.experiences }))}
        unit={["experiência", "experiências"]}
      />
    </div>
  );
}

type Item = { id: string; name: string; plural: string | null; icon: string; slug: string; count: number };

function Section({
  title,
  hint,
  kind,
  items,
  unit,
}: {
  title: string;
  hint: string;
  kind: "HOSPEDAGEM" | "EXPERIENCIA";
  items: Item[];
  unit: [string, string];
}) {
  return (
    <Card className="p-6">
      <h2 className="font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{hint}</p>
      <ul className="mt-5 divide-y divide-line rounded-xl border border-line">
        {items.map((c, i) => {
          const Icon = categoryIcon(c.icon);
          return (
            <li key={c.id} className="p-4">
              <details className="group">
                <summary className="flex cursor-pointer list-none items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forest-50">
                    <Icon className="h-4 w-4 text-forest-700" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">
                      {c.name}
                      {c.plural && <span className="font-normal text-muted"> · {c.plural}</span>}
                    </span>
                    <span className="text-xs text-muted">
                      {plural(c.count, unit[0], unit[1])} · /{c.slug}
                    </span>
                  </span>
                  <span className="text-sm font-semibold underline group-open:hidden">Editar</span>
                  <span className="hidden text-sm font-semibold underline group-open:inline">Fechar</span>
                </summary>
                <div className="mt-4 space-y-4 border-t border-line pt-4">
                  <CategoryForm kind={kind} category={c} />
                  <div className="flex flex-wrap gap-2">
                    <ActionButton action={moveCategory.bind(null, c.id, -1)} className={i === 0 ? "hidden" : ""}>
                      <ArrowUp className="h-3.5 w-3.5" /> Subir
                    </ActionButton>
                    <ActionButton action={moveCategory.bind(null, c.id, 1)} className={i === items.length - 1 ? "hidden" : ""}>
                      <ArrowDown className="h-3.5 w-3.5" /> Descer
                    </ActionButton>
                    <ActionButton action={deleteCategory.bind(null, c.id)} variant="danger" confirm={`Excluir a categoria "${c.name}"?`}>
                      Excluir
                    </ActionButton>
                  </div>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
      <div className="mt-6 rounded-xl bg-sand-50 p-4">
        <p className="mb-3 text-sm font-semibold">Nova categoria</p>
        <CategoryForm kind={kind} />
      </div>
    </Card>
  );
}
