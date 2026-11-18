import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { ArrowRight, Camera, Car, Compass, HeartHandshake, Leaf, MapPinned, PackageOpen, Sparkles } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { getCurrentUser } from "@/lib/auth";
import { getCategories, getCities, getCityBySlug, getExperiences, getFavoriteIds, getKits, getPublishedProperties } from "@/lib/queries";
import { getBanners, getHomeTexts, type HomeTexts } from "@/lib/home-content";
import { categoryIcon } from "@/lib/icons";
import { parseJsonObject } from "@/lib/format";
import { ButtonLink, CardGridSkeleton, Container, SectionTitle, Skeleton } from "@/components/ui";
import { SearchBar } from "@/components/site/search-bar";
import { HeroCarousel } from "@/components/site/hero-carousel";
import { ExperienceCard, KitCard, PropertyCard } from "@/components/site/cards";

const CITY = "sao-goncalo-do-rio-preto";
const PILLAR_ICONS = { viagem: Car, conexao: HeartHandshake, sustentabilidade: Leaf } as const;

export default function HomePage() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <Home />
    </Suspense>
  );
}

function HomeSkeleton() {
  return (
    <Container className="pt-4 sm:pt-6">
      <Skeleton className="h-[520px] rounded-[28px] sm:h-[560px]" />
      <div className="mt-8 flex gap-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} className="h-12 w-40 rounded-full" />
        ))}
      </div>
      <div className="mt-14">
        <CardGridSkeleton count={4} />
      </div>
    </Container>
  );
}

async function Home() {
  const [texts, heroBanners, stripBanners, types] = await Promise.all([
    getHomeTexts(),
    getBanners("HERO"),
    getBanners("FAIXA"),
    getCategories("HOSPEDAGEM"),
  ]);
  const shortcuts = [
    ...types.map((t) => ({ href: `/hospedagens?tipo=${t.slug}`, label: t.plural || t.name, icon: categoryIcon(t.icon) })),
    { href: "/experiencias", label: "Experiências", icon: Compass },
    { href: "/kits", label: "Kits completos", icon: PackageOpen },
    { href: "/clube", label: "Clube Natura", icon: Sparkles },
  ];
  const slides = heroBanners.length
    ? heroBanners
    : [
        {
          id: "padrao",
          eyebrow: "Começando por São Gonçalo do Rio Preto, MG",
          title: "Viagens que aproximam a família",
          subtitle: null,
          imageUrl: "https://images.unsplash.com/photo-1470071459604-3b5ec3a7fe05?auto=format&fit=crop&w=2400&q=80",
          ctaLabel: null,
          ctaHref: null,
        },
      ];

  return (
    <>
      {/* Banners + busca */}
      <section className="pt-4 sm:pt-6">
        <Container>
          <HeroCarousel slides={slides}>
            <Suspense fallback={<Skeleton className="h-[68px] rounded-full bg-white/80" />}>
              <HeroSearch />
            </Suspense>
          </HeroCarousel>

          <nav className="scrollbar-none mt-8 flex gap-3 overflow-x-auto pb-1">
            {shortcuts.map(({ href, label, icon: Icon }) => (
              <Link
                key={href}
                href={href}
                className="flex shrink-0 items-center gap-2.5 rounded-full border border-line px-5 py-3 text-sm font-medium transition-colors hover:border-ink"
              >
                <Icon className="h-4 w-4 text-forest-600" strokeWidth={1.8} />
                {label}
              </Link>
            ))}
          </nav>
        </Container>
      </section>

      {/* Hospedagens */}
      <section className="mt-14">
        <Container>
          <SectionTitle title={texts["properties.title"]} subtitle={texts["properties.subtitle"]} action={<SeeAll href="/hospedagens" />} />
          <Suspense fallback={<CardGridSkeleton count={4} />}>
            <FeaturedProperties />
          </Suspense>
        </Container>
      </section>

      {/* Faixas promocionais */}
      {stripBanners.map((b) => (
        <section key={b.id} className="mt-20">
          <Container>
            <div className="grid overflow-hidden rounded-[28px] bg-clay-50 ring-1 ring-clay-100 md:grid-cols-[1.1fr_1fr]">
              <div className="flex flex-col justify-center p-8 sm:p-12">
                {b.eyebrow && <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">{b.eyebrow}</p>}
                <h2 className="mt-2 text-3xl font-bold tracking-tight">{b.title}</h2>
                {b.subtitle && <p className="mt-3 text-ink/75 sm:text-lg">{b.subtitle}</p>}
                {b.ctaLabel && b.ctaHref && (
                  <ButtonLink href={b.ctaHref} variant="accent" size="lg" className="mt-6 self-start">
                    {b.ctaLabel}
                  </ButtonLink>
                )}
              </div>
              <div className="relative min-h-64">
                <Image src={b.imageUrl} alt="" fill sizes="(max-width: 768px) 100vw, 45vw" className="object-cover" />
              </div>
            </div>
          </Container>
        </section>
      ))}

      {/* Pilares */}
      <section className="mt-24 bg-sand-50 py-16 sm:py-20">
        <Container>
          <div className="max-w-2xl">
            <p className="text-sm font-semibold uppercase tracking-wider text-clay-600">{texts["pillars.eyebrow"]}</p>
            <h2 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">{texts["pillars.title"]}</h2>
            <p className="mt-3 text-muted sm:text-lg">{texts["pillars.text"]}</p>
          </div>
          <div className="mt-10 grid gap-5 md:grid-cols-3">
            {BRAND.pillars.map((p) => {
              const Icon = PILLAR_ICONS[p.key];
              return (
                <div key={p.key} className="rounded-2xl bg-white p-7 ring-1 ring-line">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-forest-50">
                    <Icon className="h-5 w-5 text-forest-700" strokeWidth={1.8} />
                  </span>
                  <h3 className="mt-5 text-lg font-semibold">{p.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted">{p.text}</p>
                </div>
              );
            })}
          </div>
        </Container>
      </section>

      {/* Experiências */}
      <section className="mt-20">
        <Container>
          <SectionTitle title={texts["experiences.title"]} subtitle={texts["experiences.subtitle"]} action={<SeeAll href="/experiencias" />} />
          <Suspense fallback={<CardGridSkeleton count={4} />}>
            <ExperiencesRow />
          </Suspense>
        </Container>
      </section>

      {/* Kits */}
      <section className="mt-20">
        <Container>
          <SectionTitle title={texts["kits.title"]} subtitle={texts["kits.subtitle"]} action={<SeeAll href="/kits" />} />
          <Suspense fallback={<Skeleton className="h-72 rounded-2xl" />}>
            <KitsRow />
          </Suspense>
        </Container>
      </section>

      {/* Pé na estrada */}
      <section className="mt-24">
        <Container>
          <div className="grid overflow-hidden rounded-[28px] bg-forest-800 text-white lg:grid-cols-2">
            <div className="relative min-h-72">
              <Image src={texts["road.image"]} alt="Família viajando de carro por uma estrada" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover" />
            </div>
            <div className="p-8 sm:p-12">
              <p className="text-sm font-semibold uppercase tracking-wider text-clay-400">{texts["road.eyebrow"]}</p>
              <h2 className="mt-2 text-3xl font-bold tracking-tight">{texts["road.title"]}</h2>
              <p className="mt-3 text-white/75">{texts["road.text"]}</p>
              <Suspense fallback={<Skeleton className="mt-8 h-48 bg-white/10" />}>
                <RoadTrips />
              </Suspense>
            </div>
          </div>
        </Container>
      </section>

      <Curation texts={texts} />
    </>
  );
}

function Curation({ texts }: { texts: HomeTexts }) {
  return (
    <section className="mt-24">
      <Container>
        <SectionTitle title={texts["curation.title"]} subtitle={texts["curation.subtitle"]} />
        <div className="grid gap-5 md:grid-cols-3">
          {[
            { icon: MapPinned, title: "Visita presencial", text: "Conhecemos o lugar, os anfitriões e a história por trás de cada casa." },
            { icon: Camera, title: "Fotos e vídeos", text: "Produzimos conteúdo próprio, mostrado aqui e nas nossas redes sociais." },
            { icon: Sparkles, title: "Selo sustentável", text: "Verificamos práticas como energia solar, compostagem e trabalho local." },
          ].map(({ icon: Icon, title, text }, i) => (
            <div key={title} className="flex gap-4 rounded-2xl border border-line p-6">
              <span className="text-3xl font-bold text-forest-200">{i + 1}</span>
              <div>
                <h3 className="flex items-center gap-2 font-semibold">
                  <Icon className="h-4 w-4 text-clay-600" /> {title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </Container>
    </section>
  );
}

function SeeAll({ href }: { href: string }) {
  return (
    <Link href={href} className="hidden shrink-0 items-center gap-1 text-sm font-semibold underline-offset-4 hover:underline sm:flex">
      Ver tudo <ArrowRight className="h-4 w-4" />
    </Link>
  );
}

async function HeroSearch() {
  const cities = await getCities();
  return <SearchBar cities={cities.map((c) => ({ slug: c.slug, name: `${c.name}, ${c.state}` }))} />;
}

async function FeaturedProperties() {
  const [properties, user] = await Promise.all([getPublishedProperties(), getCurrentUser()]);
  const favorites = await getFavoriteIds(user?.id);
  return (
    <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {properties.slice(0, 8).map((p, i) => (
        <PropertyCard key={p.id} property={p} favorited={favorites.has(p.id)} priority={i < 4} />
      ))}
    </div>
  );
}

async function ExperiencesRow() {
  const experiences = await getExperiences();
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
      {experiences.slice(0, 4).map((e) => (
        <ExperienceCard key={e.id} experience={e} />
      ))}
    </div>
  );
}

async function KitsRow() {
  const kits = await getKits();
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {kits.slice(0, 2).map((k) => (
        <KitCard key={k.id} kit={k} />
      ))}
    </div>
  );
}

type RoadTrip = { from: string; km: number; hours: string; tip: string };

async function RoadTrips() {
  const city = await getCityBySlug(CITY);
  const trips = parseJsonObject<RoadTrip[]>(city?.roadTrips, []);
  return (
    <>
      <ul className="mt-8 divide-y divide-white/10">
        {trips.map((t) => (
          <li key={t.from} className="py-4">
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-semibold">Saindo de {t.from}</span>
              <span className="shrink-0 text-sm text-white/70">
                {t.km} km · {t.hours}
              </span>
            </div>
            <p className="mt-1 text-sm text-white/70">{t.tip}</p>
          </li>
        ))}
      </ul>
      <ButtonLink href={`/destinos/${CITY}`} variant="accent" className="mt-6">
        Conhecer o destino
      </ButtonLink>
    </>
  );
}
