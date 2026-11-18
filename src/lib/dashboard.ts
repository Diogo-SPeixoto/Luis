import "server-only";
import { connection } from "next/server";
import { db } from "./db";

const DAY = 86_400_000;

function startOfUtcDay(d = new Date()) {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

const dayLabel = new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short", timeZone: "UTC" });

/** Noites de [a,b) que caem dentro de [from,to). */
function overlapNights(a: Date, b: Date, from: Date, to: Date) {
  const start = Math.max(a.getTime(), from.getTime());
  const end = Math.min(b.getTime(), to.getTime());
  return Math.max(0, Math.round((end - start) / DAY));
}

/** Métricas do painel do proprietário (ou de todas as casas, para o admin). */
export async function getOwnerMetrics(propertyIds: string[]) {
  await connection();
  const today = startOfUtcDay();
  const d30 = new Date(today.getTime() - 29 * DAY);
  const d60 = new Date(today.getTime() - 59 * DAY);
  const monthStart = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const monthEnd = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + 1, 1));
  const daysInMonth = Math.round((monthEnd.getTime() - monthStart.getTime()) / DAY);
  const inProps = { propertyId: { in: propertyIds } };

  const [views, viewsPrev, requests30, monthBookings, recentViews] = await Promise.all([
    db.propertyView.count({ where: { ...inProps, createdAt: { gte: d30 } } }),
    db.propertyView.count({ where: { ...inProps, createdAt: { gte: d60, lt: d30 } } }),
    db.booking.count({ where: { ...inProps, createdAt: { gte: d30 } } }),
    db.booking.findMany({
      where: { ...inProps, status: "CONFIRMADA", checkIn: { lt: monthEnd }, checkOut: { gt: monthStart } },
      select: { checkIn: true, checkOut: true, totalPrice: true, clubPayout: true },
    }),
    db.propertyView.findMany({ where: { ...inProps, createdAt: { gte: d30 } }, select: { createdAt: true } }),
  ]);

  const nightsBooked = monthBookings.reduce((s, b) => s + overlapNights(b.checkIn, b.checkOut, monthStart, monthEnd), 0);
  const revenueMonth = monthBookings
    .filter((b) => b.checkIn >= monthStart && b.checkIn < monthEnd)
    .reduce((s, b) => s + b.totalPrice + b.clubPayout, 0);

  const buckets = new Map<number, number>();
  for (let i = 0; i < 30; i++) buckets.set(d30.getTime() + i * DAY, 0);
  for (const v of recentViews) {
    const key = startOfUtcDay(v.createdAt).getTime();
    if (buckets.has(key)) buckets.set(key, (buckets.get(key) ?? 0) + 1);
  }
  const series = Array.from(buckets.entries()).map(([t, n]) => ({
    date: new Date(t).toISOString().slice(0, 10),
    label: dayLabel.format(new Date(t)).replace(".", ""),
    views: n,
  }));

  return {
    views,
    viewsDelta: viewsPrev ? ((views - viewsPrev) / viewsPrev) * 100 : null,
    requests30,
    conversion: views ? (requests30 / views) * 100 : 0,
    revenueMonth,
    occupancy: propertyIds.length ? (nightsBooked / (daysInMonth * propertyIds.length)) * 100 : 0,
    series,
    monthLabel: new Intl.DateTimeFormat("pt-BR", { month: "long", timeZone: "UTC" }).format(monthStart),
  };
}

/** Dias ocupados (reservas confirmadas) de uma casa nos próximos meses. */
export async function getOccupiedDays(propertyId: string, months = 2) {
  const today = startOfUtcDay();
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 1));
  const to = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() + months, 1));
  const bookings = await db.booking.findMany({
    where: { propertyId, status: { in: ["CONFIRMADA", "PENDENTE"] }, checkIn: { lt: to }, checkOut: { gt: from } },
    select: { checkIn: true, checkOut: true, status: true },
  });
  const confirmed = new Set<string>();
  const pending = new Set<string>();
  for (const b of bookings) {
    for (let t = b.checkIn.getTime(); t < b.checkOut.getTime(); t += DAY) {
      const key = new Date(t).toISOString().slice(0, 10);
      (b.status === "CONFIRMADA" ? confirmed : pending).add(key);
    }
  }
  return { from, months, confirmed: [...confirmed], pending: [...pending], today: today.toISOString().slice(0, 10) };
}
