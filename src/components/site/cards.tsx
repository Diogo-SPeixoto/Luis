import Image from "next/image";
import Link from "next/link";
import { Clock, Leaf, Star, Users } from "lucide-react";
import { parseJsonArray } from "@/lib/format";
import { getI18n } from "@/i18n/server";
import { fmt, pl } from "@/i18n/config";
import { tr } from "@/i18n/dictionaries";
import { brlL, decimalL } from "@/i18n/format";
import { ratingOf, type KitData, type PropertyCardData } from "@/lib/queries";
import { ImageCarousel } from "./image-carousel";
import { FavoriteButton } from "./favorite-button";

export async function PropertyCard({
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
  const { t, locale } = await getI18n();
  const rating = ratingOf(property.reviews);
  const sustainable = parseJsonArray(property.sustainability).length >= 3;
  return (
    <Link href={`/hospedagens/${property.slug}${query}`} className="group block">
      <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-sand-100">
        <ImageCarousel images={property.images.map((i) => i.url)} alt={property.title} priority={priority} />
        <FavoriteButton propertyId={property.id} initial={favorited} />
        {sustainable && (
          <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full bg-white/95 px-2.5 py-1 text-xs font-semibold text-forest-700 shadow-sm">
            <Leaf className="h-3.5 w-3.5" /> {t.cards.sustainable}
          </span>
        )}
      </div>
      <div className="mt-3 space-y-0.5">
        <div className="flex items-start justify-between gap-3">
          <h3 className="font-semibold leading-snug text-ink">{property.title}</h3>
          {rating && (
            <span className="flex shrink-0 items-center gap-1 text-sm">
              <Star className="h-3.5 w-3.5 fill-ink" /> {decimalL(rating, locale)}
            </span>
          )}
        </div>
        <p className="text-sm text-muted">
          {tr(t.categories, property.type.name)} · {property.city.name}
        </p>
        <p className="text-sm text-muted">
          {pl(property.maxGuests, t.common.guests_one, t.common.guests_other)} · {pl(property.bedrooms, t.common.bedrooms_one, t.common.bedrooms_other)}
        </p>
        <p className="pt-1 text-sm">
          <span className="font-semibold">{brlL(property.pricePerNight, locale)}</span> <span className="text-muted">{t.common.night}</span>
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

export async function ExperienceCard({ experience }: { experience: ExperienceCardData }) {
  const { t, locale } = await getI18n();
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
          {tr(t.categories, experience.category.name)}
        </span>
        <div className="absolute inset-x-0 bottom-0 p-4 text-white">
          <h3 className="text-lg font-semibold leading-tight">{experience.title}</h3>
          <p className="mt-1 line-clamp-2 text-sm text-white/85">{experience.summary}</p>
        </div>
      </div>
      <div className="mt-3 flex items-center justify-between text-sm">
        <span className="flex items-center gap-1.5 text-muted">
          <Clock className="h-3.5 w-3.5" /> {fmt(t.common.hours, { n: decimalL(experience.durationHours, locale) })} ·{" "}
          {t.difficulty[experience.difficulty] ?? experience.difficulty}
        </span>
        <span>
          <span className="font-semibold">{brlL(experience.pricePerPerson, locale)}</span>
          <span className="text-muted"> {t.common.perPerson}</span>
        </span>
      </div>
    </Link>
  );
}

export async function KitCard({ kit }: { kit: KitData }) {
  const { t, locale } = await getI18n();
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
          {fmt(t.cards.kit, { days: pl(kit.days, t.common.days_one, t.common.days_other) })}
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
            <Users className="h-4 w-4" /> {fmt(t.common.upTo, { n: kit.maxPeople })}
          </span>
          <span className="text-right">
            <span className="block text-lg font-semibold">{brlL(kit.price, locale)}</span>
            <span className="text-xs text-muted">{t.cards.perFamily}</span>
          </span>
        </div>
      </div>
    </Link>
  );
}
