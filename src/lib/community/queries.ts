import "server-only";
import { headers } from "next/headers";
import { db } from "../db";
import { walletBalances, toCampaignRule } from "./service";
import { getCommunitySettings } from "./settings";

/** Endereço público do site (para montar links de indicação e QR Codes). */
export async function siteUrl() {
  if (process.env.SITE_URL) return process.env.SITE_URL.replace(/\/$/, "");
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

export function referralUrl(base: string, code: string, path = "/", source?: "qr" | "wa") {
  const params = new URLSearchParams();
  if (path !== "/") params.set("para", path);
  if (source) params.set("o", source);
  const q = params.toString();
  return `${base}/c/${code}${q ? `?${q}` : ""}`;
}

/** Primeiro nome + inicial do sobrenome (LGPD: o participante não vê dados completos de quem indicou). */
export function maskName(name: string) {
  const [first, ...rest] = name.trim().split(/\s+/);
  const last = rest.at(-1);
  return last ? `${first} ${last[0]}.` : first;
}

export async function getMemberDashboard(userId: string) {
  const member = await db.communityMember.findUnique({ where: { userId } });
  if (!member) return null;
  const now = new Date();
  const [settings, clicks, qrClicks, referrals, commissions, wallet, transactions, payouts, partnerships, campaigns, properties, experiences] =
    await Promise.all([
      getCommunitySettings(),
      db.referralClick.count({ where: { memberId: member.id } }),
      db.referralClick.count({ where: { memberId: member.id, source: "QR" } }),
      db.referral.findMany({
        where: { memberId: member.id },
        include: { referredUser: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 50,
      }),
      db.commission.findMany({
        where: { memberId: member.id },
        include: {
          booking: { select: { checkIn: true, checkOut: true, status: true, totalPrice: true, property: { select: { title: true, slug: true } }, guest: { select: { name: true } } } },
          campaign: { select: { name: true } },
          bonusLots: { select: { amount: true, expiresAt: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      walletBalances(userId, now),
      db.walletTransaction.findMany({ where: { userId }, orderBy: { createdAt: "desc" }, take: 100 }),
      db.payout.findMany({ where: { memberId: member.id }, orderBy: { requestedAt: "desc" } }),
      db.partnership.findMany({ where: { memberId: member.id }, orderBy: { createdAt: "desc" } }),
      db.campaign.findMany({ where: { status: "ATIVA", startsAt: { lte: now }, endsAt: { gte: now } }, orderBy: { endsAt: "asc" } }),
      db.property.findMany({
        where: { status: "PUBLICADO", referralEligible: true },
        select: { id: true, title: true, slug: true, pricePerNight: true, images: { orderBy: { position: "asc" }, take: 1, select: { url: true } } },
        orderBy: [{ featured: "desc" }, { title: "asc" }],
      }),
      db.experience.findMany({ where: { status: "PUBLICADO" }, select: { id: true, title: true, slug: true, imageUrl: true }, orderBy: { title: "asc" } }),
    ]);

  const realBookings = commissions.filter((c) => c.booking.status !== "RECUSADA" && c.booking.status !== "CANCELADA");
  const completed = commissions.filter((c) => c.booking.status === "CONFIRMADA" && c.booking.checkOut <= now);
  return {
    member,
    settings,
    stats: {
      clicks,
      qrClicks,
      referred: referrals.length,
      bookings: realBookings.length,
      completed: completed.length,
      generated: completed.reduce((s, c) => s + c.booking.totalPrice, 0), // reais
    },
    referrals: referrals.map((r) => ({ id: r.id, name: maskName(r.referredUser.name), createdAt: r.createdAt })),
    commissions: commissions.map((c) => ({ ...c, guestName: maskName(c.booking.guest.name) })),
    wallet,
    transactions,
    payouts,
    partnerships,
    campaigns: campaigns
      .map((c) => ({ ...c, rule: toCampaignRule(c) }))
      .filter((c) => c.rule.audience.length === 0 || c.rule.audience.includes(member.category)),
    properties,
    experiences,
  };
}

export type MemberDashboard = NonNullable<Awaited<ReturnType<typeof getMemberDashboard>>>;
