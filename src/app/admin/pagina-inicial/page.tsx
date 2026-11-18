import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { ArrowDown, ArrowUp, ExternalLink } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getBanners, getHomeTexts, HOME_TEXT_FIELDS } from "@/lib/home-content";
import { deleteBanner, moveBanner, toggleBanner } from "@/actions/site";
import { Badge, Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/action-button";
import { BannerForm, HomeTextsForm } from "@/components/admin/site-forms";

export const metadata: Metadata = { title: "Página inicial" };

export default function HomeEditorPage() {
  return (
    <>
      <PageHeader
        title="Página inicial"
        subtitle="Banners, fotos e textos da home. As alterações aparecem no site assim que você salva."
        action={
          <Link href="/" target="_blank" className="inline-flex items-center gap-1.5 text-sm font-semibold underline">
            Ver página inicial <ExternalLink className="h-3.5 w-3.5" />
          </Link>
        }
      />
      <Suspense fallback={<Skeleton className="h-[600px]" />}>
        <Editor />
      </Suspense>
    </>
  );
}

async function Editor() {
  await connection();
  await requireUser(["ADMIN"], "/admin/pagina-inicial");
  const [hero, strips, texts] = await Promise.all([getBanners("HERO", true), getBanners("FAIXA", true), getHomeTexts()]);

  return (
    <div className="space-y-10">
      <BannerList
        title="Carrossel do topo"
        hint="Os banners passam sozinhos a cada 7 segundos, com a busca por cima. O primeiro é o que aparece ao abrir o site."
        banners={hero}
        placement="HERO"
      />
      <BannerList
        title="Faixas no meio da página"
        hint="Blocos de destaque logo depois das hospedagens. Bons para campanhas (clube, feriados, kits)."
        banners={strips}
        placement="FAIXA"
      />
      <section>
        <h2 className="text-lg font-semibold">Textos das seções</h2>
        <p className="mb-4 mt-1 text-sm text-muted">Títulos e textos de cada parte da página inicial.</p>
        <HomeTextsForm fields={HOME_TEXT_FIELDS} values={texts} />
      </section>
    </div>
  );
}

type Banner = Awaited<ReturnType<typeof getBanners>>[number];

function BannerList({ title, hint, banners, placement }: { title: string; hint: string; banners: Banner[]; placement: "HERO" | "FAIXA" }) {
  return (
    <section>
      <h2 className="text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{hint}</p>
      <div className="mt-4 space-y-3">
        {banners.map((b, i) => (
          <Card key={b.id} className="overflow-hidden">
            <details className="group">
              <summary className="flex cursor-pointer list-none flex-wrap items-center gap-4 p-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={b.imageUrl} alt="" className="h-16 w-28 shrink-0 rounded-lg object-cover" />
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 font-semibold">
                    {b.title} {!b.active && <Badge>Oculto</Badge>}
                  </p>
                  <p className="truncate text-sm text-muted">{b.subtitle || b.eyebrow || "Sem texto"}</p>
                </div>
                <span className="text-sm font-semibold underline group-open:hidden">Editar</span>
                <span className="hidden text-sm font-semibold underline group-open:inline">Fechar</span>
              </summary>
              <div className="space-y-5 border-t border-line p-5">
                <div className="flex flex-wrap gap-2">
                  <ActionButton action={toggleBanner.bind(null, b.id)}>{b.active ? "Ocultar" : "Mostrar no site"}</ActionButton>
                  {i > 0 && (
                    <ActionButton action={moveBanner.bind(null, b.id, -1)}>
                      <ArrowUp className="h-3.5 w-3.5" /> Subir
                    </ActionButton>
                  )}
                  {i < banners.length - 1 && (
                    <ActionButton action={moveBanner.bind(null, b.id, 1)}>
                      <ArrowDown className="h-3.5 w-3.5" /> Descer
                    </ActionButton>
                  )}
                  <ActionButton action={deleteBanner.bind(null, b.id)} variant="danger" confirm="Excluir este banner?">
                    Excluir
                  </ActionButton>
                </div>
                <BannerForm banner={b} />
              </div>
            </details>
          </Card>
        ))}
        <Card className="p-0">
          <details>
            <summary className="cursor-pointer list-none p-4 text-sm font-semibold text-forest-700">+ Novo banner</summary>
            <div className="border-t border-line p-5">
              <BannerForm placement={placement} />
            </div>
          </details>
        </Card>
      </div>
    </section>
  );
}
