import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { BOOKING_STATUSES, type BookingStatus } from "@/lib/constants";
import { StatusTabs } from "@/components/dashboard/status-tabs";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { BookingList, bookingRowInclude } from "@/components/dashboard/booking-list";

export const metadata: Metadata = { title: "Pedidos e reservas" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function OwnerBookingsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title="Pedidos e reservas" subtitle="Aceite ou recuse os pedidos. O hóspede vê a resposta na hora." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <List searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function List({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const user = await requireUser(["OWNER", "ADMIN"], "/proprietario/reservas");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && (BOOKING_STATUSES as readonly string[]).includes(sp.status) ? (sp.status as BookingStatus) : undefined;

  const bookings = await db.booking.findMany({
    where: { property: { ownerId: user.id }, ...(status ? { status } : {}) },
    include: bookingRowInclude,
    orderBy: [{ checkIn: "desc" }],
  });

  return (
    <>
      <StatusTabs base="/proprietario/reservas" active={status} />
      <BookingList bookings={bookings} />
    </>
  );
}
