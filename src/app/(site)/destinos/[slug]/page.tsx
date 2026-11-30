import Image from "next/image";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Car } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { getCityBySlug, getExperiences, getFavoriteIds, getPublishedProperties } from "@/lib/queries";
import { parseJsonObject } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { fmt } from "@/i18n/config";
import { Container, SectionTitle, Skeleton } from "@/components/ui";
import { ExperienceCard, PropertyCard } from "@/components/site/cards";

type Params = Promise<{ slug: string }>;
type RoadTrip = { from: string; km: number; hours: string; tip: string };

export default function DestinationPage({ params }: { params: Params }) {
  return (
    <Suspense
      fallback={
        <Container className="pt-8">
          <Skeleton className="h-[480px] rounded-3xl" />
        </Container>
      }
    >
      <Destination params={params} />
    </Suspense>
  );
}

async function Destination({ params }: { params: Params }) {
  const [{ slug }, { t }] = await Promise.all([params, getI18n()]);
  const D = t.destination;
  const city = await getCityBySlug(slug);
  if (!city) notFound();
  const [properties, experiences, user] = await Promise.all([
    getPublishedProperties({ city: slug }),
    getExperiences(),
    getCurrentUser(),
  ]);
  const favorites = await getFavoriteIds(user?.id);
  const trips = parseJsonObject<RoadTrip[]>(city.roadTrips, []);

  return (
    <>
      <Container className="pt-6 sm:pt-8">
        <div className="relative overflow-hidden rounded-[28px]">
          <Image src={city.coverUrl} alt={city.name} fill priority sizes="100vw" className="object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/20 to-transparent" />
          <div className="relative flex min-h-[460px] flex-col justify-end p-6 text-white sm:p-12">
            <p className="text-sm font-semibold uppercase tracking-wider text-white/80">{fmt(D.eyebrow, { state: city.state })}</p>
            <h1 className="mt-2 text-4xl font-bold tracking-tight sm:text-6xl">{city.name}</h1>
            <p className="mt-3 max-w-2xl text-lg text-white/90">{city.tagline}</p>
          </div>
        </div>

        <div className="mt-12 grid gap-12 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <h2 className="text-2xl font-semibold tracking-tight">{D.about}</h2>
            <p className="mt-4 text-lg leading-relaxed text-ink/80">{city.description}</p>
          </div>
          <div className="rounded-2xl bg-forest-800 p-7 text-white">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              <Car className="h-5 w-5 text-clay-400" /> {D.byCar}
            </h2>
            <ul className="mt-4 divide-y divide-white/10">
              {trips.map((trip) => (
                <li key={trip.from} className="py-3.5">
                  <div className="flex justify-between gap-3">
                    <span className="font-medium">{fmt(D.from, { city: trip.from })}</span>
                    <span className="text-sm text-white/70">
                      {trip.km} km · {trip.hours}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-white/65">{trip.tip}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </Container>

      <Container className="mt-16">
        <SectionTitle title={fmt(D.whereStay, { city: city.name })} />
        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {properties.map((p) => (
            <PropertyCard key={p.id} property={p} favorited={favorites.has(p.id)} />
          ))}
        </div>
      </Container>

      <Container className="mt-16">
        <SectionTitle title={D.todo} />
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {experiences
            .filter((e) => e.cityId === city.id)
            .map((e) => (
              <ExperienceCard key={e.id} experience={e} />
            ))}
        </div>
      </Container>
    </>
  );
}
