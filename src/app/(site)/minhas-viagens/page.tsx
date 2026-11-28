import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { CalendarDays, Car, Sparkles, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getI18n } from "@/i18n/server";
import { fmt, pl } from "@/i18n/config";

import { brlL, dateRangeL } from "@/i18n/format";
import { brlCents } from "@/lib/community/calc";
import { cancelBooking } from "@/actions/bookings";
import { ButtonLink, Container, EmptyState, Skeleton } from "@/components/ui";
import { BookingStatusBadge } from "@/components/status-badges";
import { ActionButton } from "@/components/action-button";

export const metadata: Metadata = { title: "Minhas viagens" };

export default function TripsPage() {
  return (
    <Container className="max-w-4xl pt-10">
      <Suspense fallback={<Skeleton className="mt-8 h-40" />}>
        <Trips />
      </Suspense>
    </Container>
  );
}

async function Trips() {
  await connection();
  const user = await requireUser(undefined, "/minhas-viagens");
  const { t, locale } = await getI18n();
  const T = t.trips;
  const title = <h1 className="text-3xl font-bold tracking-tight">{T.title}</h1>;
  const bookings = await db.booking.findMany({
    where: { guestId: user.id },
    include: {
      property: { include: { images: { orderBy: { position: "asc" }, take: 1 }, city: true } },
      items: { include: { experience: true, kit: true } },
    },
    orderBy: { checkIn: "desc" },
  });

  if (bookings.length === 0) {
    return (
      <>
        {title}
        <div className="mt-8">
          <EmptyState title={T.emptyTitle} text={T.emptyText} action={<ButtonLink href="/hospedagens">{T.seeProperties}</ButtonLink>} />
        </div>
      </>
    );
  }

  const now = new Date();
  const upcoming = bookings.filter((b) => b.checkOut >= now);
  const past = bookings.filter((b) => b.checkOut < now);

  return (
    <>
    {title}
    <div className="mt-8 space-y-12">
      {[
        { title: T.upcoming, list: upcoming },
        { title: T.past, list: past },
      ]
        .filter((g) => g.list.length > 0)
        .map((group) => (
          <section key={group.title}>
            <h2 className="mb-4 text-lg font-semibold">{group.title}</h2>
            <div className="space-y-4">
              {group.list.map((b) => (
                <article key={b.id} className="flex flex-col gap-4 rounded-2xl border border-line p-4 sm:flex-row">
                  <Link href={`/hospedagens/${b.property.slug}`} className="relative aspect-[4/3] w-full shrink-0 overflow-hidden rounded-xl sm:w-48">
                    {b.property.images[0] && <Image src={b.property.images[0].url} alt="" fill sizes="192px" className="object-cover" />}
                  </Link>
                  <div className="flex flex-1 flex-col">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <Link href={`/hospedagens/${b.property.slug}`} className="font-semibold hover:underline">
                          {b.property.title}
                        </Link>
                        <p className="text-sm text-muted">{b.property.city.name}</p>
                      </div>
                      <BookingStatusBadge status={b.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink/80">
                      <span className="flex items-center gap-1.5">
                        <CalendarDays className="h-4 w-4" /> {dateRangeL(b.checkIn, b.checkOut, locale)}
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Users className="h-4 w-4" /> {pl(b.guests, t.common.people_one, t.common.people_other)}
                      </span>
                      {b.originCity && (
                        <span className="flex items-center gap-1.5">
                          <Car className="h-4 w-4" /> {fmt(T.leaving, { city: b.originState ? `${b.originCity} - ${b.originState}` : b.originCity })}
                          {b.distanceKm ? ` · ~${b.distanceKm} km` : ""}
                        </span>
                      )}
                    </div>
                    {b.clubNights > 0 && (
                      <p className="mt-2 inline-flex w-fit items-center gap-1.5 rounded-full bg-forest-50 px-2.5 py-1 text-xs font-semibold text-forest-800">
                        <Sparkles className="h-3.5 w-3.5" /> {fmt(T.clubEscape, { nights: pl(b.clubNights, t.common.nights_one, t.common.nights_other) })}
                      </p>
                    )}
                    {b.items.length > 0 && (
                      <p className="mt-2 text-sm text-muted">
                        {fmt(T.experiences, { list: b.items.map((i) => i.kit?.title ?? i.experience?.title).filter(Boolean).join(", ") })}
                      </p>
                    )}
                    <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                      <p className="text-sm">
                        {T.total} <span className="font-semibold">{brlL(b.totalPrice, locale)}</span>
                        {b.walletCreditUsed + b.walletBonusUsed > 0 && (
                          <span className="block text-xs text-clay-700">{fmt(T.wallet, { value: brlCents(b.walletCreditUsed + b.walletBonusUsed) })}</span>
                        )}
                      </p>
                      {b.checkIn > now && ["PENDENTE", "CONFIRMADA"].includes(b.status) && (
                        <ActionButton action={cancelBooking.bind(null, b.id)} variant="danger" confirm={T.cancelConfirm}>
                          {T.cancel}
                        </ActionButton>
                      )}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        ))}
    </div>
    </>
  );
}
