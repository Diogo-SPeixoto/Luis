import { Badge } from "./ui";
import {
  BOOKING_STATUS_LABEL,
  PROPERTY_STATUS_LABEL,
  type BookingStatus,
  type PropertyStatus,
} from "@/lib/constants";

const bookingTone = { PENDENTE: "amber", CONFIRMADA: "green", RECUSADA: "red", CANCELADA: "neutral" } as const;
const propertyTone = { RASCUNHO: "neutral", EM_CURADORIA: "blue", PUBLICADO: "green", PAUSADO: "amber" } as const;

export function BookingStatusBadge({ status }: { status: string }) {
  const s = status as BookingStatus;
  return <Badge tone={bookingTone[s] ?? "neutral"}>{BOOKING_STATUS_LABEL[s] ?? status}</Badge>;
}

export function PropertyStatusBadge({ status }: { status: string }) {
  const s = status as PropertyStatus;
  return <Badge tone={propertyTone[s] ?? "neutral"}>{PROPERTY_STATUS_LABEL[s] ?? status}</Badge>;
}
