import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";

// Exportação CSV (abre no Excel/Planilhas). Só administração.
// Valores em reais com vírgula decimal; separador ";" (padrão brasileiro).

const money = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
const date = (d: Date | null | undefined) => (d ? d.toISOString().slice(0, 10) : "");
const cell = (v: unknown) => {
  const s = String(v ?? "");
  return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(request: NextRequest) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const tipo = request.nextUrl.searchParams.get("tipo") ?? "comissoes";
  let rows: unknown[][] = [];

  if (tipo === "comissoes") {
    const list = await db.commission.findMany({
      include: { member: { include: { user: true } }, booking: { include: { property: true } }, campaign: true },
      orderBy: { createdAt: "asc" },
    });
    rows = [
      ["id", "criada_em", "participante", "codigo", "reserva", "hospedagem", "check_in", "check_out", "valor_reserva", "base_elegivel", "taxa_%", "comissao", "status", "liberada_em", "atribuicao", "campanha"],
      ...list.map((c) => [
        c.id,
        date(c.createdAt),
        c.member.user.name,
        c.member.code,
        c.bookingId,
        c.booking.property.title,
        date(c.booking.checkIn),
        date(c.booking.checkOut),
        money(c.booking.totalPrice * 100),
        money(c.baseAmount),
        (c.rateBps / 100).toString().replace(".", ","),
        money(c.amount),
        c.status,
        date(c.releasedAt),
        c.attributionSource,
        c.campaign?.name ?? "",
      ]),
    ];
  } else if (tipo === "saques") {
    const list = await db.payout.findMany({ include: { member: { include: { user: true } }, commissions: true }, orderBy: { requestedAt: "asc" } });
    rows = [
      ["id", "pedido_em", "participante", "tipo_chave", "chave_pix", "valor", "status", "pago_em", "comprovante", "comissoes"],
      ...list.map((p) => [p.id, date(p.requestedAt), p.member.user.name, p.pixKeyType, p.pixKey, money(p.amount), p.status, date(p.paidAt), p.receipt ?? "", p.commissions.map((c) => c.id).join(" ")]),
    ];
  } else if (tipo === "bonus") {
    const list = await db.bonusLot.findMany({ include: { user: true, campaign: true }, orderBy: { grantedAt: "asc" } });
    rows = [
      ["id", "participante", "campanha", "valor", "saldo", "concedido_em", "vence_em", "status"],
      ...list.map((l) => [l.id, l.user.name, l.campaign.name, money(l.amount), money(l.remaining), date(l.grantedAt), date(l.expiresAt), l.status]),
    ];
  } else {
    const list = await db.walletTransaction.findMany({ include: { user: true }, orderBy: { createdAt: "asc" } });
    rows = [
      ["id", "data", "usuario", "saldo", "tipo", "valor", "descricao", "reserva", "comissao", "lote_credito", "lote_bonus", "saque", "responsavel"],
      ...list.map((t) => [t.id, t.createdAt.toISOString(), t.user.name, t.bucket, t.type, money(t.amount), t.description, t.bookingId ?? "", t.commissionId ?? "", t.creditLotId ?? "", t.bonusLotId ?? "", t.payoutId ?? "", t.actorId ?? ""]),
    ];
  }

  const csv = "﻿" + rows.map((r) => r.map(cell).join(";")).join("\r\n");
  return new NextResponse(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="comunidade-${tipo}-${new Date().toISOString().slice(0, 10)}.csv"`,
    },
  });
}
