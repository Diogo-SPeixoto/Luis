import Image from "next/image";
import Link from "next/link";
import { Clock, Leaf, Star, Users } from "lucide-react";
import { brl, parseJsonArray, plural } from "@/lib/format";
import { DIFFICULTY_LABEL, type Difficulty } from "@/lib/constants";
import { ratingOf, type KitData, type PropertyCardData } from "@/lib/queries";
import { ImageCarousel } from "./image-carousel";
import { FavoriteButton } from "./favorite-button";

export function PropertyCard({
  property,
  favorited = false,
  priority,
  query = "",
}: {
  property: PropertyCardData;
  favorited?: boolean;
  priority?: boolean;
  query?: string;
}) {
  const rating = ratingOf(property.reviews);
  const sustainable = parseJsonArray(property.sustainability).length >= 3;
  return (
    <Link href={`/hospedagens/${property.slug}${query}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand-100">
        <ImageCarousel images={property.images.map((i) => i.url)} alt={property.title} priority={priority} />
        <FavoriteButton propertyId={property.id} initial={favorited} />
        {sustainable && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-forest-700 shadow-sm">
            <Leaf className="h-3.5 w-3.5" /> Selo sustentável
          </span>
        )}
      </div>
      <div className="mt-3 space-y-0.5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold leading-snug text-ink">{property.title}</h3>
          {rating && (
            <span className="flex shrink-0 items-center gap-1 text-sm">
              <Star className="h-3.5 w-3.5 fill-ink" /> {rating.toFixed(2).replace(".", ",")}
            </span>
          )}
        </div>
        <p className="text-sm text-muted">
          {property.type.name} · {property.city.name}
        </p>
        <p className="text-sm text-muted">
          {plural(property.maxGuests, "hóspede", "hóspedes")} · {plural(property.bedrooms, "quarto", "quartos")}
        </p>
        <p className="pt-1 text-sm">
          <span className="font-semibold">{brl(property.pricePerNight)}</span> <span className="text-muted">noite</span>
        </p>
      </div>
    </Link>
  );
}

type ExperienceCardData = {
  slug: string;
  title: string;
  summary: string;
  category: { name: string };
  imageUrl: string;
  durationHours: number;
  pricePerPerson: number;
  difficulty: string;
};

export function ExperienceCard({ experience }: { experience: ExperienceCardData }) {
  return (
    <Link href={`/experiencias/${experience.slug}`} className="group block">
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-sand-100">
        <Image
          src={experience.imageUrl}
          alt={experience.title}
          fill
          sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
          className="object-cover transition-transform duration-500 group-hover:scale-[1.03]"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <span className="absolute left-3 top-3 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-ink">
          {experience.category.name}
        </span>
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <h3 className="text-lg font-semibold leading-tight">{experience.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-white/85">{experience.summary}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="flex items-center gap-1.5 text-muted">
          <Clock className="h-3.5 w-3.5" /> {String(experience.durationHours).replace(".", ",")}h ·{" "}
          {DIFFICULTY_LABEL[experience.difficulty as Difficulty]}
        </span>
        <span>
          <span className="font-semibold">{brl(experience.pricePerPerson)}</span>
          <span className="text-muted"> /pessoa</span>
        </span>
      </div>
    </Link>
  );
}

export function KitCard({ kit }: { kit: KitData }) {
  return (
    <Link
      href={`/kits/${kit.slug}`}
      className="group grid overflow-hidden rounded-2xl border border-line bg-white transition-shadow hover:shadow-lg sm:grid-cols-[1fr_1.1fr]"
    >
      <div className="relative aspect-[4/3] sm:aspect-auto sm:min-h-64">
        <Image src={kit.imageUrl} alt={kit.title} fill sizes="(max-width: 640px) 100vw, 33vw" className="object-cover" />
      </div>
      <div className="flex flex-col p-5 sm:p-6">
        <span className="text-xs font-semibold uppercase tracking-wider text-clay-600">
          Kit · {plural(kit.days, "dia", "dias")}
        </span>
        <h3 className="mt-1.5 text-lg font-semibold leading-snug">{kit.title}</h3>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{kit.summary}</p>
        <ul className="mt-4 space-y-1.5 text-sm">
          {kit.items.map((item) => (
            <li key={item.id} className="flex items-center gap-2">
              <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-forest-50 px-1 text-[11px] font-semibold text-forest-700">
                {item.day}
              </span>
              {item.experience.title}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex items-end justify-between pt-5">
          <span className="flex items-center gap-1.5 text-sm text-muted">
            <Users className="h-4 w-4" /> até {kit.maxPeople} pessoas
          </span>
          <span className="text-right">
            <span className="block text-lg font-semibold">{brl(kit.price)}</span>
            <span className="text-xs text-muted">por família</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
