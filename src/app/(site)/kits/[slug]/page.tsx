import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Clock, Users } from "lucide-react";
import { getKitBySlug } from "@/lib/queries";
import { brl, parseJsonArray, plural } from "@/lib/format";
import { ButtonLink, Container, Skeleton } from "@/components/ui";

type Params = Promise<{ slug: string }>;

export default function KitPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <Container className="pt-8">
          <Skeleton className="h-[420px] rounded-3xl" />
        </Container>
      }
    >
      <Detail params={params} />
    </Suspense>
  );
}

async function Detail({ params }: { params: Params }) {
  const { slug } = await params;
  const kit = await getKitBySlug(slug);
  if (!kit || kit.status !== "PUBLICADO") notFound();

  const days = Array.from(new Set(kit.items.map((i) => i.day))).sort((a, b) => a - b);
  const separate = kit.items.reduce((s, i) => s + i.experience.pricePerPerson * kit.maxPeople, 0);
  const gallery = parseJsonArray(kit.gallery);
  const bookHref = kit.property ? `/hospedagens/${kit.property.slug}` : "/hospedagens";

  return (
    <Container className="pt-6 sm:pt-8">
      <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
        <div>
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
            <Image src={kit.imageUrl} alt={kit.title} fill priority sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
          </div>
          {gallery.length > 0 && (
            <div className="mt-3 grid grid-cols-3 gap-3">
              {gallery.slice(0, 3).map((src) => (
                <div key={src} className="relative aspect-[4/3] overflow-hidden rounded-xl bg-sand-100">
                  <Image src={src} alt={kit.title} fill sizes="(max-width: 1024px) 33vw, 16vw" className="object-cover" />
                </div>
              ))}
            </div>
          )}
        </div>
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">Kit completo · {kit.city.name}</p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{kit.title}</h1>
          <p className="mt-3 leading-relaxed text-muted sm:text-lg">{kit.description}</p>
          <div className="mt-6 flex flex-wrap gap-4 text-sm">
            <span className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-forest-600" /> {plural(kit.days, "dia", "dias")}
            </span>
            <span className="flex items-center gap-2">
              <Users className="h-4 w-4 text-forest-600" /> até {kit.maxPeople} pessoas
            </span>
          </div>
          <div className="mt-8 flex flex-wrap items-center gap-5 rounded-2xl border border-line p-5">
            <div>
              <p className="text-2xl font-semibold">{brl(kit.price)}</p>
              <p className="text-sm text-muted">
                por família{separate > kit.price && <> · separado sairia {brl(separate)}</>}
              </p>
            </div>
            <ButtonLink href={bookHref} variant="accent" size="lg" className="ml-auto">
              {kit.property ? `Reservar na ${kit.property.title}` : "Escolher hospedagem"}
            </ButtonLink>
          </div>
        </div>
      </div>

      <section className="mt-16">
        <h2 className="text-2xl font-semibold tracking-tight">Roteiro</h2>
        <div className="mt-6 space-y-8">
          {days.map((day) => (
            <div key={day} className="grid gap-4 sm:grid-cols-[120px_1fr]">
              <p className="text-sm font-semibold uppercase tracking-wider text-forest-600">Dia {day}</p>
              <div className="space-y-3">
                {kit.items
                  .filter((i) => i.day === day)
                  .map((i) => (
                    <Link
                      key={i.id}
                      href={`/experiencias/${i.experience.slug}`}
                      className="flex items-center gap-4 rounded-2xl border border-line p-3 transition-shadow hover:shadow-md"
                    >
                      <div className="relative h-20 w-24 shrink-0 overflow-hidden rounded-xl">
                        <Image src={i.experience.imageUrl} alt="" fill sizes="96px" className="object-cover" />
                      </div>
                      <div>
                        <p className="text-xs text-muted">{i.experience.category.name}</p>
                        <p className="font-semibold">{i.experience.title}</p>
                        <p className="line-clamp-1 text-sm text-muted">{i.experience.summary}</p>
                      </div>
                    </Link>
                  ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </Container>
  );
}
