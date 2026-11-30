import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { BOOKING_STATUSES, type BookingStatus } from "@/lib/constants";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { StatusTabs } from "@/components/dashboard/status-tabs";
import { BookingList, adminBookingRowInclude } from "@/components/dashboard/booking-list";

export const metadata: Metadata = { title: "Reservas" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function AdminBookingsPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title="Reservas" subtitle="Todos os pedidos da plataforma. A administração também pode responder por um proprietário, validar pagamentos e registrar reembolsos." />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <List searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function List({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  await requireUser(["ADMIN"], "/admin/reservas");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && (BOOKING_STATUSES as readonly string[]).includes(sp.status) ? (sp.status as BookingStatus) : undefined;
  const bookings = await db.booking.findMany({
    where: status ? { status } : {},
    include: adminBookingRowInclude,
    orderBy: { checkIn: "desc" },
  });
  return (
    <>
      <StatusTabs base="/admin/reservas" active={status} />
      <BookingList bookings={bookings} adminTools />
    </>
  );
}
