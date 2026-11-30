import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { BadgeCheck, Bath, BedDouble, Camera, Car, Check, Clock, Dog, Leaf, MapPin, Navigation, PlayCircle, Star, Users } from "lucide-react";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getActiveSubscription, getExperiences, getFavoriteIds, getKits, getPropertyBySlug, ratingOf } from "@/lib/queries";
import { PROPERTY_STATUS_LABEL, BED_TYPES, type PropertyStatus, type Room } from "@/lib/constants";
import { parseRooms } from "@/lib/rooms";
import { cityLabel, formatDuration, ORIGIN_CITIES } from "@/lib/geo";
import { getOriginText, personalTrip } from "@/lib/origin";
import { clubContext } from "@/lib/club-server";
import { walletBalances } from "@/lib/community/service";
import { referralUrl, siteUrl } from "@/lib/community/queries";
import { setOrigin } from "@/actions/engagement";
import { getI18n } from "@/i18n/server";
import { fmt, pl } from "@/i18n/config";
import { tr, type Dictionary } from "@/i18n/dictionaries";
import { decimalL, fullDateL } from "@/i18n/format";
import { VideoPlayer } from "@/components/site/video-player";
import { parseJsonArray, parseJsonObject } from "@/lib/format";
import { Badge, Container, Skeleton } from "@/components/ui";
import { Gallery } from "@/components/site/gallery";
import { BookingCard } from "@/components/site/booking-card";
import { FavoriteButton } from "@/components/site/favorite-button";
import { ViewTracker } from "@/components/site/view-tracker";
import { ExperienceCard } from "@/components/site/cards";
import { CopyButton } from "@/components/community/client";

type Params = Promise<{ slug: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function PropertyPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  return (
    <Suspense fallback={<DetailSkeleton />}>
      <PropertyDetail params={params} searchParams={searchParams} />
    </Suspense>
  );
}

function DetailSkeleton() {
  return (
    <Container className="pt-8">
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="mt-6 h-[460px] rounded-3xl" />
    </Container>
  );
}

type RoadTrip = { from: string; km: number; hours: string; tip: string };
const str = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

/** "1 cama de casal e 1 cama de solteiro" no idioma escolhido. */
function describeBedsL(room: Room, t: Dictionary) {
  const parts = BED_TYPES.filter((b) => room.beds[b.key]).map((b) => {
    const n = room.beds[b.key]!;
    const [one, many] = t.bedTypes[b.key];
    return `${n} ${n === 1 ? one : many}`;
  });
  if (parts.length === 0) return t.property.noBeds;
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} ${t.property.and} ${parts.at(-1)}`;
}

function adviceL(minutes: number, t: Dictionary) {
  if (minutes > 9 * 60) return t.property.adviceLong;
  if (minutes > 4 * 60) return t.property.adviceMid;
  return t.property.adviceShort;
}

async function PropertyDetail({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  const [{ slug }, sp, { t, locale }] = await Promise.all([params, searchParams, getI18n()]);
  const [property, user] = await Promise.all([getPropertyBySlug(slug), getCurrentUser()]);
  if (!property) notFound();

  // Hospedagens fora do ar só aparecem para a administração e para o dono (pré-visualização)
  const isPreview = property.status !== "PUBLICADO";
  if (isPreview && !(user?.role === "ADMIN" || (user && property.ownerId === user.id))) notFound();

  const [experiences, allKits, favorites, originText, subscription, wallet, member] = await Promise.all([
    getExperiences(),
    getKits(),
    getFavoriteIds(user?.id),
    getOriginText(user),
    getActiveSubscription(user?.id),
    user ? walletBalances(user.id) : null,
    user ? db.communityMember.findUnique({ where: { userId: user.id }, select: { code: true, status: true } }) : null,
  ]);
  const club = await clubContext(subscription);
  const rooms = parseRooms(property.rooms);
  const destination =
    property.latitude != null && property.longitude != null
      ? { lat: property.latitude, lng: property.longitude }
      : property.city.latitude != null && property.city.longitude != null
        ? { lat: property.city.latitude, lng: property.city.longitude }
        : null;
  const myTrip = personalTrip(originText, destination);
  const rating = ratingOf(property.reviews);
  const amenities = parseJsonArray(property.amenities);
  const sustainability = parseJsonArray(property.sustainability);
  const trips = parseJsonObject<RoadTrip[]>(property.city.roadTrips, []);
  const mapsUrl =
    property.latitude && property.longitude ? `https://www.google.com/maps/search/?api=1&query=${property.latitude},${property.longitude}` : null;
  const p = t.property;
  const c = t.common;
  const myLink = member?.status === "ATIVO" && property.referralEligible ? referralUrl(await siteUrl(), member.code, `/hospedagens/${property.slug}`) : null;

  // Kits gerais da cidade + kits feitos para esta hospedagem
  const kitsForBooking = allKits.filter((k) => k.cityId === property.cityId && (!k.propertyId || k.propertyId === property.id));

  return (
    <Container className="pt-6 sm:pt-8">
      {!isPreview && <ViewTracker propertyId={property.id} />}
      {isPreview && (
        <div className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900 ring-1 ring-amber-100">
          {p.preview} <strong>{PROPERTY_STATUS_LABEL[property.status as PropertyStatus]}</strong>
        </div>
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight sm:text-3xl">{property.title}</h1>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
            {rating && (
              <span className="flex items-center gap-1 font-medium">
                <Star className="h-3.5 w-3.5 fill-ink" /> {decimalL(rating, locale)} ·{" "}
                <a href="#avaliacoes" className="underline">
                  {pl(property.reviews.length, c.reviews_one, c.reviews_other)}
                </a>
              </span>
            )}
            {rating && <span className="text-muted">·</span>}
            <Link href={`/destinos/${property.city.slug}`} className="font-medium underline">
              {property.city.name}, {property.city.state}
            </Link>
          </p>
        </div>
        <FavoriteButton propertyId={property.id} initial={favorites.has(property.id)} variant="inline" />
      </div>

      <div className="mt-6">
        <Gallery images={property.images} title={property.title} />
      </div>

      <div className="mt-10 grid gap-12 lg:grid-cols-[1fr_380px] lg:gap-20">
        <div className="min-w-0">
          {/* Resumo */}
          <div className="flex items-start justify-between gap-6 border-b border-line pb-8">
            <div>
              <h2 className="text-xl font-semibold">
                {tr(t.categories, property.type.name)}
                {property.owner && <> · {fmt(p.host, { name: property.owner.name.split(" ").slice(0, 2).join(" ") })}</>}
              </h2>
              <p className="mt-1 text-muted">
                {pl(property.maxGuests, c.guests_one, c.guests_other)} · {pl(property.bedrooms, c.bedrooms_one, c.bedrooms_other)} ·{" "}
                {pl(property.beds, c.beds_one, c.beds_other)} · {pl(property.bathrooms, c.baths_one, c.baths_other)}
                {property.suites > 0 && <> · {pl(property.suites, c.suites_one, c.suites_other)}</>}
              </p>
            </div>
            {property.owner?.avatarUrl && (
              <Image src={property.owner.avatarUrl} alt={property.owner.name} width={56} height={56} className="h-14 w-14 shrink-0 rounded-full object-cover" />
            )}
          </div>

          {/* Destaques */}
          <ul className="space-y-6 border-b border-line py-8">
            <Highlight icon={BadgeCheck} title={p.visitedTitle} text={p.visitedText} />
            {sustainability.length >= 3 && <Highlight icon={Leaf} title={t.cards.sustainable} text={fmt(p.sustainableText, { n: sustainability.length })} />}
            {property.petFriendly && <Highlight icon={Dog} title={t.listing.pets} text={p.petsText} />}
            {property.driveTip && <Highlight icon={Car} title={p.carArrival} text={property.driveTip} />}
          </ul>

          {/* História */}
          <section className="border-b border-line py-8">
            <p className="text-lg leading-relaxed text-ink/90">{property.summary}</p>
            <h3 className="mt-8 text-lg font-semibold">{p.behind}</h3>
            <p className="mt-2 whitespace-pre-line leading-relaxed text-ink/80">{property.story}</p>
            {property.hostStory && (
              <div className="mt-6 flex gap-4 rounded-2xl bg-sand-50 p-5">
                {property.owner?.avatarUrl && (
                  <Image src={property.owner.avatarUrl} alt="" width={44} height={44} className="h-11 w-11 shrink-0 rounded-full object-cover" />
                )}
                <div>
                  <p className="font-semibold">{p.whoHosts}</p>
                  <p className="mt-1 text-sm leading-relaxed text-ink/80">{property.hostStory}</p>
                  {property.owner?.bio && <p className="mt-2 text-sm italic text-muted">“{property.owner.bio}”</p>}
                </div>
              </div>
            )}
            {property.videoUrl && (
              <div className="mt-8">
                <h3 className="flex items-center gap-2 text-lg font-semibold">
                  <PlayCircle className="h-5 w-5 text-clay-600" /> {p.video}
                </h3>
                <div className="mt-4">
                  <VideoPlayer url={property.videoUrl} title={`${p.video}: ${property.title}`} poster={property.images[0]?.url} watchLabel={t.experiences.watch} />
                </div>
              </div>
            )}
            {property.instagramUrl && (
              <div className="mt-6 flex flex-wrap gap-3">
                <a
                  href={property.instagramUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:border-ink"
                >
                  <Camera className="h-4 w-4" /> {p.social}
                </a>
              </div>
            )}
          </section>

          {/* Onde você vai dormir */}
          {rooms.length > 0 && (
            <section className="border-b border-line py-8">
              <h3 className="text-lg font-semibold">{p.sleep}</h3>
              <div className="scrollbar-none -mx-4 mt-5 flex gap-4 overflow-x-auto px-4 pb-1 sm:mx-0 sm:grid sm:grid-cols-2 sm:px-0 lg:grid-cols-3">
                {rooms.map((r, i) => (
                  <div key={i} className="w-56 shrink-0 rounded-2xl border border-line p-5 sm:w-auto">
                    <BedDouble className="h-6 w-6 text-ink" strokeWidth={1.5} />
                    <p className="mt-3 font-semibold">{r.name}</p>
                    <p className="mt-0.5 text-sm text-muted">{describeBedsL(r, t)}</p>
                    {r.suite && (
                      <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-800">
                        <Bath className="h-3.5 w-3.5" /> {p.suite}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Comodidades */}
          {amenities.length > 0 && (
            <section className="border-b border-line py-8">
              <h3 className="text-lg font-semibold">{p.offers}</h3>
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {amenities.map((a) => (
                  <li key={a} className="flex items-center gap-3 text-ink/85">
                    <Check className="h-4 w-4 text-forest-600" /> {tr(t.amenities, a)}
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Sustentabilidade */}
          {sustainability.length > 0 && (
            <section className="border-b border-line py-8">
              <h3 className="flex items-center gap-2 text-lg font-semibold">
                <Leaf className="h-5 w-5 text-forest-600" /> {p.care}
              </h3>
              <div className="mt-4 flex flex-wrap gap-2">
                {sustainability.map((s) => (
                  <Badge key={s} tone="green" className="px-3 py-1.5 text-sm">
                    {tr(t.amenities, s)}
                  </Badge>
                ))}
              </div>
            </section>
          )}

          {/* Como chegar */}
          <section className="border-b border-line py-8">
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <Car className="h-5 w-5 text-forest-600" /> {p.road}
            </h3>
            {property.neighborhood && (
              <p className="mt-2 flex items-center gap-2 text-sm text-muted">
                <MapPin className="h-4 w-4" /> {property.neighborhood}
                {mapsUrl && (
                  <a href={mapsUrl} target="_blank" rel="noreferrer" className="font-semibold text-ink underline">
                    {p.seeMap}
                  </a>
                )}
              </p>
            )}
            <div className="mt-5 rounded-2xl bg-forest-800 p-5 text-white sm:p-6">
              {myTrip?.trip ? (
                <>
                  <p className="text-sm text-white/70">{fmt(p.leavingFrom, { city: myTrip.text })}</p>
                  <p className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1 text-2xl font-semibold">
                    <span className="flex items-center gap-2">
                      <Car className="h-6 w-6 text-clay-400" /> {myTrip.trip.km} km
                    </span>
                    <span className="flex items-center gap-2">
                      <Clock className="h-6 w-6 text-clay-400" /> {fmt(p.about, { time: formatDuration(myTrip.trip.minutes) })}
                    </span>
                  </p>
                  <p className="mt-2 text-sm text-white/80">{adviceL(myTrip.trip.minutes, t)}</p>
                  <div className="mt-4 flex flex-wrap items-center gap-3">
                    <a
                      href={myTrip.mapsUrl!}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-ink"
                    >
                      <Navigation className="h-4 w-4" /> {p.openRoute}
                    </a>
                    <OriginForm label={p.changeCity} defaultValue={myTrip.text} compact t={t} />
                  </div>
                  <p className="mt-3 text-xs text-white/55">{p.estimateNote}</p>
                </>
              ) : (
                <>
                  <p className="font-semibold">{p.whereFrom}</p>
                  <p className="mt-1 text-sm text-white/75">{myTrip && !myTrip.city ? fmt(p.notFoundCity, { city: myTrip.text }) : p.askCity}</p>
                  <div className="mt-4">
                    <OriginForm label={p.calc} defaultValue="" t={t} />
                  </div>
                </>
              )}
            </div>
            <p className="mt-6 text-sm font-semibold">{p.commonRoutes}</p>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {trips.map((tp) => (
                <div key={tp.from} className="rounded-xl border border-line p-4">
                  <p className="text-sm text-muted">{fmt(p.leavingFrom, { city: tp.from })}</p>
                  <p className="mt-1 font-semibold">
                    {tp.km} km · {tp.hours}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Experiências */}
          {experiences.length > 0 && (
            <section className="border-b border-line py-8">
              <h3 className="text-lg font-semibold">{p.nearby}</h3>
              <p className="mt-1 text-sm text-muted">{p.nearbyText}</p>
              <div className="scrollbar-none -mx-4 mt-5 flex gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0">
                {experiences.map((e) => (
                  <div key={e.id} className="w-60 shrink-0">
                    <ExperienceCard experience={e} />
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Avaliações */}
          <section id="avaliacoes" className="py-8">
            <h3 className="flex items-center gap-2 text-lg font-semibold">
              <Star className="h-5 w-5 fill-ink" />
              {rating ? `${decimalL(rating, locale)} · ` : ""}
              {pl(property.reviews.length, c.reviews_one, c.reviews_other)}
            </h3>
            <div className="mt-6 grid gap-8 sm:grid-cols-2">
              {property.reviews.map((r) => (
                <div key={r.id}>
                  <div className="flex items-center gap-3">
                    {r.user.avatarUrl ? (
                      <Image src={r.user.avatarUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
                    ) : (
                      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-700 text-white">{r.user.name[0]}</span>
                    )}
                    <div>
                      <p className="text-sm font-semibold">{r.user.name}</p>
                      <p className="text-xs text-muted">{fullDateL(r.createdAt, locale)}</p>
                    </div>
                  </div>
                  <p className="mt-3 text-sm leading-relaxed text-ink/85">{r.comment}</p>
                </div>
              ))}
            </div>
          </section>
        </div>

        {/* Reserva */}
        <aside>
          <div className="lg:sticky lg:top-28">
            <BookingCard
              property={{ id: property.id, pricePerNight: property.pricePerNight, cleaningFee: property.cleaningFee, maxGuests: property.maxGuests }}
              rating={rating}
              reviewCount={property.reviews.length}
              experiences={experiences.map((e) => ({
                id: e.id,
                title: e.title,
                price: e.pricePerPerson,
                perPerson: true,
                note: `${fmt(c.hours, { n: decimalL(e.durationHours, locale) })} · ${t.difficulty[e.difficulty] ?? e.difficulty}${
                  e.minAge ? ` · ${fmt(c.fromAge, { n: e.minAge })}` : ""
                }`,
              }))}
              kits={kitsForBooking.map((k) => ({
                id: k.id,
                title: k.title,
                price: k.price,
                perPerson: false,
                note: `${pl(k.days, c.days_one, c.days_other)} · ${fmt(c.upTo, { n: k.maxPeople })}`,
              }))}
              booked={property.bookings
                .filter((b) => b.status === "CONFIRMADA")
                .map((b) => ({ from: b.checkIn.toISOString().slice(0, 10), to: b.checkOut.toISOString().slice(0, 10) }))}
              initial={{
                checkIn: str(sp.checkIn),
                checkOut: str(sp.checkOut),
                guests: Number(str(sp.hospedes)) || undefined,
              }}
              loggedIn={!!user}
              origin={myTrip?.text ?? null}
              originOptions={ORIGIN_OPTIONS}
              club={club}
              wallet={wallet && wallet.spendable > 0 ? { credits: wallet.credits, bonus: wallet.bonus, accepted: property.walletEligible } : null}
            />
            <p className="mt-4 flex items-center justify-center gap-2 text-sm text-muted">
              <Users className="h-4 w-4" /> {fmt(p.hostsUpTo, { people: pl(property.maxGuests, c.people_one, c.people_other) })}
            </p>
            {myLink && (
              <div className="mt-4 rounded-2xl bg-clay-50 p-4 text-sm ring-1 ring-clay-100">
                <p className="text-ink/80">{p.referralTip}</p>
                <CopyButton text={myLink} label={p.shareLink} className="mt-3 h-9 w-full" />
              </div>
            )}
          </div>
        </aside>
      </div>
    </Container>
  );
}

const ORIGIN_OPTIONS = ORIGIN_CITIES.map(cityLabel);

function OriginForm({ label, defaultValue, compact, t }: { label: string; defaultValue: string; compact?: boolean; t: Dictionary }) {
  return (
    <form action={setOrigin} className="flex flex-1 gap-2">
      <input
        name="origin"
        defaultValue={compact ? "" : defaultValue}
        list="origin-list"
        required
        placeholder={compact ? t.property.otherCity : t.property.cityExample}
        aria-label={t.property.cityAria}
        className="h-10 min-w-0 flex-1 rounded-xl border border-white/20 bg-white/10 px-3 text-sm text-white placeholder:text-white/50 focus:border-white/60 focus:outline-none"
      />
      <datalist id="origin-list">
        {ORIGIN_OPTIONS.map((o) => (
          <option key={o} value={o} />
        ))}
      </datalist>
      <button type="submit" className="h-10 shrink-0 rounded-xl bg-clay-500 px-4 text-sm font-semibold text-white hover:bg-clay-600">
        {label}
      </button>
    </form>
  );
}

function Highlight({ icon: Icon, title, text }: { icon: React.ComponentType<{ className?: string; strokeWidth?: number }>; title: string; text: string }) {
  return (
    <li className="flex gap-5">
      <Icon className="mt-0.5 h-6 w-6 shrink-0 text-ink" strokeWidth={1.5} />
      <div>
        <p className="font-semibold">{title}</p>
        <p className="text-sm text-muted">{text}</p>
      </div>
    </li>
  );
}

