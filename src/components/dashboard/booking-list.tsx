import Image from "next/image";
import Link from "next/link";
import { MapPin, MessageSquareText, Sparkles } from "lucide-react";
import { respondToBooking } from "@/actions/bookings";
import { brl, dateRange, fullDate, nightsBetween, plural } from "@/lib/format";
import { ActionButton } from "@/components/action-button";
import { BookingStatusBadge } from "@/components/status-badges";
import { EmptyState } from "@/components/ui";

export type BookingRow = {
  id: string;
  checkIn: Date;
  checkOut: Date;
  guests: number;
  totalPrice: number;
  status: string;
  message: string | null;
  createdAt: Date;
  clubNights?: number;
  clubPayout?: number;
  originCity?: string | null;
  originState?: string | null;
  distanceKm?: number | null;
  guest: { name: string; email: string; avatarUrl: string | null };
  property: { title: string; slug: string };
  items: { kit: { title: string } | null; experience: { title: string } | null }[];
};

export function BookingList({ bookings, showProperty = true, empty = "Nenhum pedido por aqui." }: { bookings: BookingRow[]; showProperty?: boolean; empty?: string }) {
  if (bookings.length === 0) return <EmptyState title={empty} />;
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {bookings.map((b) => (
        <div key={b.id} className="flex flex-col gap-4 p-5 lg:flex-row lg:items-center">
          <div className="flex min-w-0 flex-1 items-start gap-3">
            {b.guest.avatarUrl ? (
              <Image src={b.guest.avatarUrl} alt="" width={40} height={40} className="h-10 w-10 shrink-0 rounded-full object-cover" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-forest-700 text-sm text-white">{b.guest.name[0]}</span>
            )}
            <div className="min-w-0">
              <p className="font-semibold">
                {b.guest.name}
                {showProperty && (
                  <span className="font-normal text-muted">
                    {" "}
                    · <Link href={`/hospedagens/${b.property.slug}`} className="hover:underline">{b.property.title}</Link>
                  </span>
                )}
              </p>
              <p className="text-sm text-ink/80">
                {dateRange(b.checkIn, b.checkOut)} · {plural(nightsBetween(b.checkIn, b.checkOut), "noite", "noites")} ·{" "}
                {plural(b.guests, "pessoa", "pessoas")}
              </p>
              {b.originCity && (
                <p className="mt-0.5 flex items-center gap-1 text-sm text-muted">
                  <MapPin className="h-3.5 w-3.5" /> Saindo de {b.originCity}
                  {b.originState && ` - ${b.originState}`}
                  {b.distanceKm ? ` · ~${b.distanceKm} km` : ""}
                </p>
              )}
              {b.items.length > 0 && (
                <p className="mt-0.5 text-sm text-muted">+ {b.items.map((i) => i.kit?.title ?? i.experience?.title).join(", ")}</p>
              )}
              {b.message && (
                <p className="mt-2 flex gap-2 rounded-lg bg-sand-50 px-3 py-2 text-sm text-ink/80">
                  <MessageSquareText className="mt-0.5 h-4 w-4 shrink-0 text-muted" /> {b.message}
                </p>
              )}
              <p className="mt-1 text-xs text-muted">Pedido em {fullDate(b.createdAt)}</p>
            </div>
          </div>
          <div className="flex items-center justify-between gap-4 lg:w-72 lg:justify-end">
            <div className="text-right">
              {b.clubNights ? (
                <>
                  <p className="inline-flex items-center gap-1 rounded-full bg-forest-50 px-2 py-0.5 text-xs font-semibold text-forest-800">
                    <Sparkles className="h-3 w-3" /> Clube · {plural(b.clubNights, "noite", "noites")}
                  </p>
                  <p className="font-semibold tabular-nums">{brl(b.clubPayout ?? 0)}</p>
                  <p className="text-xs text-muted">repasse do clube{b.totalPrice > 0 ? ` + ${brl(b.totalPrice)} pagos` : ""}</p>
                </>
              ) : (
                <p className="font-semibold tabular-nums">{brl(b.totalPrice)}</p>
              )}
              <BookingStatusBadge status={b.status} />
            </div>
            {b.status === "PENDENTE" && (
              <div className="flex gap-2">
                <ActionButton action={respondToBooking.bind(null, b.id, "RECUSADA")} variant="danger" confirm="Recusar este pedido?">
                  Recusar
                </ActionButton>
                <ActionButton action={respondToBooking.bind(null, b.id, "CONFIRMADA")} variant="primary">
                  Aceitar
                </ActionButton>
              </div>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

export const bookingRowInclude = {
  guest: { select: { name: true, email: true, avatarUrl: true } },
  property: { select: { title: true, slug: true } },
  items: { include: { kit: { select: { title: true } }, experience: { select: { title: true } } } },
} as const;
