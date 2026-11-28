import "server-only";
import { db } from "../db";

// Indicadores estratégicos do programa (painel da administração).
// Valores de comissão/bônus em centavos; valores de reserva em reais (padrão da plataforma).

const DONE = (b: { status: string; checkOut: Date }, now: Date) => b.status === "CONFIRMADA" && b.checkOut <= now;

export async function getProgramIndicators(now = new Date()) {
  const [members, clicks, referrals, commissions, bonusLots, walletUse, allBookings] = await Promise.all([
    db.communityMember.findMany({ include: { user: { select: { name: true, email: true } } } }),
    db.referralClick.groupBy({ by: ["memberId"], _count: true }),
    db.referral.groupBy({ by: ["memberId"], _count: true }),
    db.commission.findMany({
      include: { booking: { select: { status: true, checkOut: true, totalPrice: true, guestId: true, propertyId: true, property: { select: { title: true } } } } },
    }),
    db.bonusLot.findMany(),
    db.walletTransaction.groupBy({ by: ["bucket", "type"], _sum: { amount: true } }),
    db.booking.findMany({ where: { status: "CONFIRMADA", checkOut: { lte: now } }, select: { guestId: true } }),
  ]);

  const clicksBy = new Map(clicks.map((c) => [c.memberId, c._count]));
  const referralsBy = new Map(referrals.map((r) => [r.memberId, r._count]));
  const totalClicks = clicks.reduce((s, c) => s + c._count, 0);
  const valid = commissions.filter((c) => c.status !== "CANCELADA");
  const completed = commissions.filter((c) => DONE(c.booking, now) && c.status !== "CANCELADA");
  const revenue = completed.reduce((s, c) => s + c.booking.totalPrice, 0);
  const commissionCost = completed.reduce((s, c) => s + c.amount, 0);
  const bonusGranted = bonusLots.reduce((s, l) => s + l.amount, 0);
  const bonusExpired = bonusLots.filter((l) => l.status === "EXPIRADO").reduce((s, l) => s + l.remaining, 0);
  const bonusOpen = bonusLots.filter((l) => l.status === "ATIVO").reduce((s, l) => s + l.remaining, 0);
  const used = (bucket: string) =>
    -(walletUse.find((w) => w.bucket === bucket && w.type === "USO")?._sum.amount ?? 0) -
    (walletUse.find((w) => w.bucket === bucket && w.type === "ESTORNO")?._sum.amount ?? 0);
  const status = (s: string) => commissions.filter((c) => c.status === s).reduce((sum, c) => sum + c.amount, 0);

  // Recorrência: entre quem já concluiu hospedagem, quantos voltaram (2+ estadias)
  const stays = new Map<string, number>();
  for (const b of allBookings) stays.set(b.guestId, (stays.get(b.guestId) ?? 0) + 1);
  const travelers = stays.size;
  const returning = [...stays.values()].filter((n) => n >= 2).length;
  const referredGuests = new Set(completed.map((c) => c.booking.guestId));
  const referredReturning = [...referredGuests].filter((g) => (stays.get(g) ?? 0) >= 2).length;

  const ranking = members
    .map((m) => {
      const mine = commissions.filter((c) => c.memberId === m.id);
      const done = mine.filter((c) => DONE(c.booking, now) && c.status !== "CANCELADA");
      return {
        id: m.id,
        name: m.user.name,
        category: m.category,
        status: m.status,
        clicks: clicksBy.get(m.id) ?? 0,
        referred: referralsBy.get(m.id) ?? 0,
        bookings: mine.filter((c) => c.status !== "CANCELADA").length,
        completed: done.length,
        revenue: done.reduce((s, c) => s + c.booking.totalPrice, 0),
        commissions: done.reduce((s, c) => s + c.amount, 0),
      };
    })
    .sort((a, b) => b.revenue - a.revenue || b.bookings - a.bookings || b.clicks - a.clicks);

  const byProperty = new Map<string, { title: string; bookings: number; completed: number; revenue: number; commissions: number }>();
  for (const c of valid) {
    const row = byProperty.get(c.booking.propertyId) ?? { title: c.booking.property.title, bookings: 0, completed: 0, revenue: 0, commissions: 0 };
    row.bookings++;
    if (DONE(c.booking, now)) {
      row.completed++;
      row.revenue += c.booking.totalPrice;
      row.commissions += c.amount;
    }
    byProperty.set(c.booking.propertyId, row);
  }

  return {
    members: {
      total: members.length,
      active: members.filter((m) => m.status === "ATIVO").length,
      withSales: ranking.filter((r) => r.completed > 0).length,
      byCategory: {
        EXPLORADOR: members.filter((m) => m.category === "EXPLORADOR").length,
        EMBAIXADOR: members.filter((m) => m.category === "EMBAIXADOR").length,
        CRIADOR: members.filter((m) => m.category === "CRIADOR").length,
      },
      creatorsPending: members.filter((m) => m.creatorStatus === "PENDENTE").length,
    },
    clicks: totalClicks,
    signups: referrals.reduce((s, r) => s + r._count, 0),
    referredBookings: valid.length,
    completedBookings: completed.length,
    conversion: totalClicks ? valid.length / totalClicks : null,
    revenue,
    commissions: {
      generated: valid.reduce((s, c) => s + c.amount, 0),
      pending: status("PENDENTE"),
      available: status("DISPONIVEL"),
      requested: status("SOLICITADO"),
      paid: status("PAGO"),
      converted: status("CONVERTIDA"),
      contested: status("CONTESTADO"),
    },
    bonus: { granted: bonusGranted, used: used("BONUS"), expired: bonusExpired, open: bonusOpen },
    creditsUsed: used("CREDITO"),
    /** Custo por reserva indicada concluída (comissão + bônus), em centavos. */
    cac: completed.length ? Math.round((commissionCost + bonusGranted) / completed.length) : null,
    recurrence: { travelers, returning, rate: travelers ? returning / travelers : null, referred: referredGuests.size, referredReturning },
    ranking,
    byProperty: [...byProperty.values()].sort((a, b) => b.revenue - a.revenue),
  };
}

export async function getCampaignMetrics(campaignId: string, now = new Date()) {
  const [lots, commissions] = await Promise.all([
    db.bonusLot.findMany({ where: { campaignId } }),
    db.commission.findMany({ where: { campaignId }, include: { booking: { select: { status: true, checkOut: true, totalPrice: true } } } }),
  ]);
  const granted = lots.reduce((s, l) => s + l.amount, 0);
  const expired = lots.filter((l) => l.status === "EXPIRADO").reduce((s, l) => s + l.remaining, 0);
  const open = lots.filter((l) => l.status === "ATIVO").reduce((s, l) => s + l.remaining, 0);
  const done = commissions.filter((c) => DONE(c.booking, now) && c.status !== "CANCELADA");
  const revenueCents = done.reduce((s, c) => s + c.booking.totalPrice * 100, 0);
  const commissionCost = done.reduce((s, c) => s + c.amount, 0);
  const cost = granted + commissionCost;
  return {
    lots: lots.length,
    granted,
    used: granted - expired - open,
    expired,
    open,
    bookings: commissions.filter((c) => c.status !== "CANCELADA").length,
    completed: done.length,
    revenueCents,
    commissionCost,
    cost,
    /** Receita gerada por real investido (bônus + comissões). */
    roi: cost ? revenueCents / cost : null,
  };
}
