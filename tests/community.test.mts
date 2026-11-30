// Testes da Nature Explore Comunidade (regras + banco).
// Rodam num banco SEPARADO (prisma/test.db), nunca no banco da aplicação:
//   npm run test:community
import { test, before } from "node:test";
import assert from "node:assert/strict";

process.env.DATABASE_URL = "file:./prisma/test.db";

const calc = await import("../src/lib/community/calc.ts");
const { db } = await import("../src/lib/db.ts");
const svc = await import("../src/lib/community/service.ts");

const DAY = 86_400_000;
const now = new Date();
let propertyId = "";
let pricePerNight = 0;

async function user(name: string) {
  return db.user.create({ data: { name, email: `${name.toLowerCase()}-${Math.random().toString(36).slice(2)}@teste.local`, passwordHash: "x" } });
}

/** Simula o pedido de reserva como em src/actions/bookings.ts (mesma ordem e mesma transação). */
async function book(guestId: string, opts: { clickId?: string | null; nights?: number; walletReais?: number; daysFromNow?: number } = {}) {
  const nights = opts.nights ?? 2;
  const checkIn = new Date(now.getTime() + (opts.daysFromNow ?? 30) * DAY);
  const checkOut = new Date(checkIn.getTime() + nights * DAY);
  const lodging = nights * pricePerNight;
  const total = lodging; // sem limpeza/extras para facilitar a conta
  return db.$transaction(async (tx) => {
    const b = await tx.booking.create({
      data: { guestId, propertyId, checkIn, checkOut, guests: 2, totalPrice: total, status: "PENDENTE" },
    });
    const wallet = opts.walletReais
      ? await svc.applyWalletToBooking(tx, { userId: guestId, bookingId: b.id, requestCents: opts.walletReais * 100, maxCents: total * 100 })
      : { total: 0 };
    const attr = await svc.attributeBooking(tx, {
      bookingId: b.id,
      guestUserId: guestId,
      propertyId,
      referralEligible: true,
      cookieClickId: opts.clickId ?? null,
      quote: { lodging, lodgingDiscount: 0, cleaning: 0, extras: 0, total },
      walletUsedCents: wallet.total,
    });
    return { booking: b, attr, wallet };
  });
}

/** Faz a estadia "acontecer": confirma, move as datas para o passado e valida o pagamento. */
async function completeStay(bookingId: string) {
  await db.booking.update({
    where: { id: bookingId },
    data: { status: "CONFIRMADA", checkIn: new Date(now.getTime() - 5 * DAY), checkOut: new Date(now.getTime() - 3 * DAY) },
  });
  await svc.validatePayment(bookingId, "admin-teste", now);
}

before(async () => {
  const p = await db.property.findFirst({ where: { status: "PUBLICADO" } });
  assert.ok(p, "o banco de teste precisa do seed");
  propertyId = p.id;
  pricePerNight = p.pricePerNight;
  // R$ 500/noite deixa a conta do exemplo do regulamento redonda (2 noites = R$ 1.000)
  await db.property.update({ where: { id: p.id }, data: { pricePerNight: 500 } });
  pricePerNight = 500;
});

// ---------- Funções puras ----------

test("calc: 4,5% de R$ 1.000 = R$ 45; bônus de 3% = R$ 30", () => {
  assert.equal(calc.commissionCents(100_000, 450), 4_500);
  assert.equal(calc.campaignBonusRaw({ bonusType: "PERCENT", bonusValue: 300 }, 100_000), 3_000);
  assert.equal(calc.campaignBonusRaw({ bonusType: "FIXED", bonusValue: 2_500 }, 100_000), 2_500);
});

test("calc: base exclui limpeza/extras e o que foi pago com carteira", () => {
  const rules = { includeCleaning: false, includeExtras: false };
  assert.equal(calc.eligibleBaseCents({ lodging: 1000, lodgingDiscount: 0, cleaning: 150, extras: 300, totalPrice: 1450, walletUsedCents: 0, rules }), 100_000);
  assert.equal(calc.eligibleBaseCents({ lodging: 1000, lodgingDiscount: 100, cleaning: 0, extras: 0, totalPrice: 900, walletUsedCents: 0, rules }), 90_000);
  // pagou R$ 1.000 com R$ 200 de créditos → base máxima R$ 800
  assert.equal(calc.eligibleBaseCents({ lodging: 1000, lodgingDiscount: 0, cleaning: 0, extras: 0, totalPrice: 1000, walletUsedCents: 20_000, rules }), 80_000);
});

test("calc: reembolso parcial recalcula proporcionalmente", () => {
  assert.equal(calc.baseAfterRefund(100_000, 100_000, 25_000), 75_000);
  assert.equal(calc.baseAfterRefund(100_000, 100_000, 100_000), 0);
});

test("calc: carteira consome primeiro o bônus que vence antes, depois créditos", () => {
  const plan = calc.allocateWallet(
    10_000,
    [
      { id: "b-late", remaining: 5_000, expiresAt: new Date(now.getTime() + 90 * DAY) },
      { id: "b-soon", remaining: 3_000, expiresAt: new Date(now.getTime() + 10 * DAY) },
    ],
    [{ id: "c1", remaining: 50_000, createdAt: now }],
  );
  assert.deepEqual(
    plan.allocations.map((a) => [a.lotId, a.amount]),
    [["b-soon", 3_000], ["b-late", 5_000], ["c1", 2_000]],
  );
  assert.equal(calc.allocateWallet(999_999, [], [{ id: "c", remaining: 100 }]).total, 100, "nunca passa do saldo");
});

test("calc: atribuição — último clique vence; autoindicação e fora da janela bloqueados", () => {
  const click = (memberUserId: string, daysAgo: number) => ({ clickId: "k", memberId: "m", memberUserId, memberActive: true, clickedAt: new Date(now.getTime() - daysAgo * DAY) });
  assert.equal(calc.decideAttribution({ guestUserId: "g", now, windowDays: 30, lastClick: click("a", 2), signupClick: click("b", 1) }).ok, true);
  const self = calc.decideAttribution({ guestUserId: "g", now, windowDays: 30, lastClick: click("g", 1), signupClick: null });
  assert.equal(self.ok ? "" : self.reason, "AUTOINDICACAO");
  const old = calc.decideAttribution({ guestUserId: "g", now, windowDays: 30, lastClick: click("a", 31), signupClick: null });
  assert.equal(old.ok ? "" : old.reason, "FORA_DA_JANELA");
  const fallback = calc.decideAttribution({ guestUserId: "g", now, windowDays: 30, lastClick: click("a", 40), signupClick: click("b", 5) });
  assert.equal(fallback.ok && fallback.source, "CADASTRO");
});

// ---------- Fluxo completo no banco ----------

test("fluxo: Explorador, link, clique, reserva, comissão pendente, liberação, Pix e conversão", async () => {
  // 1-2. cadastro de Explorador com link exclusivo
  const ana = await user("Ana");
  const member = await svc.joinCommunity(ana.id, now);
  assert.equal(member.category, "EXPLORADOR");
  assert.match(member.code, /^[A-Z2-9]{6}$/);
  assert.equal((await svc.joinCommunity(ana.id, now)).id, member.id, "adesão é idempotente");

  // 3. clique registrado (o do próprio participante não conta)
  assert.equal(await svc.recordClick({ code: member.code, visitorId: "v-ana", path: "/", source: "LINK", viewerUserId: ana.id }), null);
  const click = await svc.recordClick({ code: member.code.toLowerCase(), visitorId: "v-bruno", path: "/hospedagens", source: "QR", viewerUserId: null });
  assert.ok(click);

  // 4-5. cadastro + reserva indicada → comissão pendente de R$ 45 (2 × R$ 500)
  const bruno = await user("Bruno");
  assert.ok(await svc.recordSignupReferral(bruno.id, click.id));
  const { booking, attr } = await book(bruno.id, { clickId: click.id });
  assert.ok(attr.commission);
  assert.equal(attr.commission.status, "PENDENTE");
  assert.equal(attr.commission.amount, 4_500);
  assert.equal(attr.commission.rateBps, 450);

  // 15. duplicidade: segunda comissão para a mesma reserva é rejeitada pelo banco
  await assert.rejects(
    db.commission.create({
      data: { bookingId: booking.id, memberId: member.id, attributionSource: "CLIQUE", attributedAt: now, rateBps: 450, baseAmount: 1, amount: 1 },
    }),
  );

  // não libera antes de concluir a hospedagem / validar pagamento
  assert.equal(await svc.releaseCommissions(now), 0);
  await db.booking.update({ where: { id: booking.id }, data: { status: "CONFIRMADA" } });
  await assert.rejects(svc.requestPayout(ana.id, null), /chave Pix|Nenhuma/);

  // 6. hospedagem concluída + pagamento validado → disponível
  await completeStay(booking.id);
  const released = await db.commission.findUniqueOrThrow({ where: { bookingId: booking.id } });
  assert.equal(released.status, "DISPONIVEL");
  let bal = await svc.walletBalances(ana.id, now);
  assert.equal(bal.commission.available, 4_500);

  // 7. Pix: exige chave; pedido → pago com comprovante
  await assert.rejects(svc.requestPayout(ana.id, null), /chave Pix/);
  await db.communityMember.update({ where: { id: member.id }, data: { pixKeyType: "EMAIL", pixKey: "ana@teste.local" } });
  const payout = await svc.requestPayout(ana.id, null);
  assert.equal(payout.amount, 4_500);
  await assert.rejects(svc.markPayoutPaid(payout.id, "", "admin-teste"), /comprovante/);
  await svc.markPayoutPaid(payout.id, "E1234567890PIX", "admin-teste");
  bal = await svc.walletBalances(ana.id, now);
  assert.equal(bal.commission.paid, 4_500);
  assert.equal(bal.commission.available, 0);

  // 8. conversão voluntária: nova reserva indicada → converte em Créditos Nature
  const click2 = await svc.recordClick({ code: member.code, visitorId: "v-bruno", path: "/", source: "LINK", viewerUserId: null });
  const second = await book(bruno.id, { clickId: click2!.id });
  await completeStay(second.booking.id);
  const c2 = await db.commission.findUniqueOrThrow({ where: { bookingId: second.booking.id } });
  await assert.rejects(svc.convertCommission(bruno.id, c2.id), /não participa/, "só o dono converte");
  const lot = await svc.convertCommission(ana.id, c2.id);
  assert.equal(lot.amount, 4_500);
  await assert.rejects(svc.convertCommission(ana.id, c2.id), /disponíveis/, "não converte duas vezes");
  bal = await svc.walletBalances(ana.id, now);
  assert.equal(bal.credits, 4_500);
  assert.equal(bal.commission.available, 0);

  // Embaixador automático após a primeira hospedagem concluída (Bruno entra depois de viajar)
  const brunoMember = await svc.joinCommunity(bruno.id, now);
  assert.equal(brunoMember.category, "EMBAIXADOR");
  assert.equal(brunoMember.verifiedTraveler, true);
});

test("autoindicação: participante reservando pelo próprio link não gera comissão", async () => {
  const carla = await user("Carla");
  const m = await svc.joinCommunity(carla.id, now);
  const fakeClick = await db.referralClick.create({ data: { memberId: m.id, visitorId: "v-carla", path: "/" } });
  assert.equal(await svc.recordSignupReferral(carla.id, fakeClick.id), null);
  const { attr } = await book(carla.id, { clickId: fakeClick.id });
  assert.equal(attr.commission, null);
  assert.equal(attr.reason, "AUTOINDICACAO");
});

test("campanha: bônus de 3% com validade, orçamento, uso no checkout (combinado) e expiração", async () => {
  const campaign = await db.campaign.create({
    data: {
      name: "Teste baixa temporada",
      description: "teste",
      bonusType: "PERCENT",
      bonusValue: 300,
      startsAt: new Date(now.getTime() - DAY),
      endsAt: new Date(now.getTime() + 30 * DAY),
      bonusValidityDays: 180,
      budget: 5_000, // R$ 50 de orçamento
    },
  });
  const dani = await user("Dani");
  const m = await svc.joinCommunity(dani.id, now);
  const edu = await user("Edu");
  const click = await svc.recordClick({ code: m.code, visitorId: "v-edu", path: "/", source: "LINK", viewerUserId: null });
  const { booking, attr } = await book(edu.id, { clickId: click!.id });
  assert.equal(attr.commission!.campaignId, campaign.id);
  await completeStay(booking.id);

  // 9. bônus de R$ 30 com vencimento em 180 dias
  const lot = await db.bonusLot.findFirstOrThrow({ where: { userId: dani.id } });
  assert.equal(lot.amount, 3_000);
  assert.equal(Math.round((lot.expiresAt.getTime() - now.getTime()) / DAY), 180);
  let bal = await svc.walletBalances(dani.id, now);
  assert.equal(bal.commission.available, 4_500);
  assert.equal(bal.bonus, 3_000);

  // poder de compra total = R$ 45 convertidos + R$ 30 de bônus = R$ 75, sempre separados
  const c = await db.commission.findUniqueOrThrow({ where: { bookingId: booking.id } });
  await svc.convertCommission(dani.id, c.id);
  bal = await svc.walletBalances(dani.id, now);
  assert.equal(bal.credits, 4_500);
  assert.equal(bal.bonus, 3_000);
  assert.equal(bal.spendable, 7_500);

  // orçamento: segunda indicação só recebe os R$ 20 que sobraram
  const click2 = await svc.recordClick({ code: m.code, visitorId: "v-edu", path: "/", source: "LINK", viewerUserId: null });
  const second = await book(edu.id, { clickId: click2!.id });
  await completeStay(second.booking.id);
  const lots = await db.bonusLot.findMany({ where: { userId: dani.id }, orderBy: { grantedAt: "asc" } });
  assert.equal(lots.reduce((s, l) => s + l.amount, 0), 5_000, "nunca passa do orçamento");

  // 10-11. checkout: usa R$ 60 (bônus primeiro, depois créditos) e paga o resto em dinheiro
  bal = await svc.walletBalances(dani.id, now);
  const before = bal.spendable;
  const use = await book(dani.id, { walletReais: 60 });
  assert.equal(use.wallet.total, 6_000);
  const used = await db.booking.findUniqueOrThrow({ where: { id: use.booking.id } });
  assert.equal(used.walletBonusUsed, 5_000, "bônus (com vencimento) é consumido primeiro");
  assert.equal(used.walletCreditUsed, 1_000);
  assert.equal(used.totalPrice * 100 - 6_000, 94_000, "R$ 940 pagos de forma convencional");
  bal = await svc.walletBalances(dani.id, now);
  assert.equal(bal.spendable, before - 6_000);

  // impede uso acima do saldo
  const over = await book(dani.id, { walletReais: 10_000 });
  assert.ok(over.wallet.total <= before - 6_000);
  await svc.closeBookingForCommunity(over.booking.id, "teste", null, now);

  // 13. cancelamento devolve à mesma origem
  await svc.closeBookingForCommunity(use.booking.id, "Reserva cancelada pelo hóspede", null, now);
  bal = await svc.walletBalances(dani.id, now);
  assert.equal(bal.spendable, before);
  assert.equal(bal.bonus, 5_000);

  // 12. expiração: avisos de 30/7 dias e vencimento
  const target = (await db.bonusLot.findFirstOrThrow({ where: { userId: dani.id, status: "ATIVO" } })).id;
  await db.bonusLot.update({ where: { id: target }, data: { expiresAt: new Date(now.getTime() + 5 * DAY) } });
  await svc.expireBonuses(now);
  const warned = await db.bonusLot.findUniqueOrThrow({ where: { id: target } });
  assert.ok(warned.notice30At && warned.notice7At);
  await svc.expireBonuses(new Date(now.getTime() + 6 * DAY));
  const expired = await db.bonusLot.findUniqueOrThrow({ where: { id: target } });
  assert.equal(expired.status, "EXPIRADO");
  const tx = await db.walletTransaction.findFirst({ where: { bonusLotId: target, type: "EXPIRACAO" } });
  assert.equal(tx?.amount, -expired.remaining);
});

test("cancelamento e reembolso parcial: comissão cancelada / recalculada", async () => {
  const fe = await user("Fe");
  const m = await svc.joinCommunity(fe.id, now);
  const gui = await user("Gui");
  const click = await svc.recordClick({ code: m.code, visitorId: "v-gui", path: "/", source: "LINK", viewerUserId: null });

  // cancelamento total → comissão cancelada
  const a = await book(gui.id, { clickId: click!.id });
  await db.booking.update({ where: { id: a.booking.id }, data: { status: "CANCELADA" } });
  await svc.closeBookingForCommunity(a.booking.id, "Reserva cancelada pelo hóspede", null, now);
  assert.equal((await db.commission.findUniqueOrThrow({ where: { bookingId: a.booking.id } })).status, "CANCELADA");

  // reembolso parcial de R$ 250 em R$ 1.000 → comissão de R$ 45 vira R$ 33,75
  const b = await book(gui.id, { clickId: click!.id });
  await db.booking.update({ where: { id: b.booking.id }, data: { status: "CONFIRMADA" } });
  await svc.registerRefund(b.booking.id, 250, "admin-teste", now);
  await completeStay(b.booking.id);
  const c = await db.commission.findUniqueOrThrow({ where: { bookingId: b.booking.id } });
  assert.equal(c.status, "DISPONIVEL");
  assert.equal(c.amount, 3_375);
  await assert.rejects(svc.registerRefund(b.booking.id, 100, "admin-teste", now), /não pode diminuir/);

  // contestação bloqueia e pode ser resolvida
  await svc.contestCommission(c.id, "Verificação", "admin-teste");
  await assert.rejects(svc.convertCommission(fe.id, c.id), /disponíveis/);
  await svc.resolveContest(c.id, "MANTER", "ok", "admin-teste");
  assert.equal((await db.commission.findUniqueOrThrow({ where: { id: c.id } })).status, "DISPONIVEL");
  assert.ok((await db.auditLog.count({ where: { entityId: c.id } })) >= 2, "ações administrativas auditadas");
});

test("administração: Criador Parceiro, promoção e suspensão", async () => {
  const h = await user("Helo");
  const m = await svc.joinCommunity(h.id, now);
  await db.communityMember.update({ where: { id: m.id }, data: { creatorStatus: "PENDENTE" } });
  await svc.setCreatorDecision(m.id, "APROVADO", "admin-teste");
  assert.equal((await db.communityMember.findUniqueOrThrow({ where: { id: m.id } })).category, "CRIADOR");
  await svc.setCreatorDecision(m.id, "SUSPENSO", "admin-teste");
  assert.equal((await db.communityMember.findUniqueOrThrow({ where: { id: m.id } })).category, "EXPLORADOR");
  await svc.setMemberCategory(m.id, "EMBAIXADOR", "admin-teste");
  const promoted = await db.communityMember.findUniqueOrThrow({ where: { id: m.id } });
  assert.equal(promoted.ambassadorSource, "MANUAL");
  await svc.setMemberStatus(m.id, "SUSPENSO", "teste", "admin-teste");
  assert.equal(await svc.recordClick({ code: m.code, visitorId: "x", path: "/", source: "LINK", viewerUserId: null }), null, "suspenso não rastreia");
});
