// Remove a vitrine criada por `npm run vitrine:criar`: hospedagens, experiências, kits e banners de exemplo
// e as contas de teste (@natureexplore.com). Não mexe em cidade, categorias, planos do clube nem em dados reais.
// Se encontrar reserva ou indicação de uma pessoa real ligada à vitrine, para sem apagar nada.
import "dotenv/config";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const VITRINE_EMAILS = [
  "admin@natureexplore.com",
  "proprietario@natureexplore.com",
  "joao@natureexplore.com",
  "hotel@natureexplore.com",
  "hospede@natureexplore.com",
];
const PROPERTIES = [
  "casa-do-rio-preto", "pousada-sempre-viva", "chale-serra-do-espinhaco", "hotel-mirante-do-vale",
  "casa-da-vo-lourdes", "casa-beijinho", "refugio-estrelado", "casa-moderna-da-cachoeira",
];
const EXPERIENCES = [
  "caiaque-no-rio-preto", "quadriciclo-estradas-de-terra", "moto-de-trilha-na-serra",
  "guia-parque-estadual", "trilha-das-cachoeiras", "noite-de-estrelas",
];
const KITS = ["fim-de-semana-em-familia", "aventura-sobre-rodas", "imersao-no-parque"];
const BANNERS = [
  "Viagens que aproximam a família",
  "Uma casa diferente a cada mês",
  "Remar, pedalar, olhar o céu",
  "12 escapadas por ano, a partir de R$ 590/mês",
];

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

const ids = (rows: { id: string }[]) => rows.map((r) => r.id);

async function main() {
  const users = ids(await db.user.findMany({ where: { email: { in: VITRINE_EMAILS } }, select: { id: true } }));
  const props = ids(await db.property.findMany({ where: { slug: { in: PROPERTIES } }, select: { id: true } }));
  const exps = ids(await db.experience.findMany({ where: { slug: { in: EXPERIENCES } }, select: { id: true } }));
  const kits = ids(await db.experienceKit.findMany({ where: { OR: [{ slug: { in: KITS } }, { propertyId: { in: props } }] }, select: { id: true } }));
  const bookings = ids(
    await db.booking.findMany({ where: { OR: [{ propertyId: { in: props } }, { guestId: { in: users } }] }, select: { id: true } }),
  );
  const members = ids(await db.communityMember.findMany({ where: { userId: { in: users } }, select: { id: true } }));

  // Dados reais ligados à vitrine? Então não apaga nada.
  const realBookings = await db.booking.count({ where: { id: { in: bookings }, guestId: { notIn: users } } });
  const realItems = await db.bookingItem.count({
    where: { OR: [{ experienceId: { in: exps } }, { kitId: { in: kits } }], bookingId: { notIn: bookings } },
  });
  const realReferrals = await db.referral.count({
    where: {
      OR: [
        { memberId: { in: members }, referredUserId: { notIn: users } },
        { referredUserId: { in: users }, memberId: { notIn: members } },
      ],
    },
  });
  const realCommissions = await db.commission.count({ where: { memberId: { in: members }, bookingId: { notIn: bookings } } });
  if (realBookings || realItems || realReferrals || realCommissions) {
    console.error(
      `Nada foi apagado: há dados de pessoas reais ligados à vitrine (reservas: ${realBookings + realItems}, ` +
        `indicações: ${realReferrals}, comissões: ${realCommissions}). Resolva pelo /admin antes.`,
    );
    process.exit(1);
  }

  await db.$transaction(async (tx) => {
    const commissions = ids(
      await tx.commission.findMany({ where: { OR: [{ bookingId: { in: bookings } }, { memberId: { in: members } }] }, select: { id: true } }),
    );
    await tx.walletTransaction.deleteMany({ where: { OR: [{ userId: { in: users } }, { bookingId: { in: bookings } }] } });
    await tx.bonusLot.deleteMany({ where: { OR: [{ userId: { in: users } }, { commissionId: { in: commissions } }] } });
    await tx.creditLot.deleteMany({ where: { OR: [{ userId: { in: users } }, { commissionId: { in: commissions } }] } });
    await tx.commission.deleteMany({ where: { id: { in: commissions } } });
    await tx.payout.deleteMany({ where: { memberId: { in: members } } });
    await tx.referral.deleteMany({ where: { OR: [{ memberId: { in: members } }, { referredUserId: { in: users } }] } });
    await tx.referralClick.deleteMany({ where: { memberId: { in: members } } });
    await tx.partnership.deleteMany({ where: { OR: [{ memberId: { in: members } }, { propertyId: { in: props } }] } });
    await tx.communityMember.deleteMany({ where: { id: { in: members } } });
    await tx.clubCredit.updateMany({ where: { bookingId: { in: bookings } }, data: { bookingId: null } });
    await tx.subscription.deleteMany({ where: { userId: { in: users } } });
    await tx.booking.deleteMany({ where: { id: { in: bookings } } });
    await tx.kitItem.deleteMany({ where: { OR: [{ kitId: { in: kits } }, { experienceId: { in: exps } }] } });
    await tx.experienceKit.deleteMany({ where: { id: { in: kits } } });
    await tx.experience.deleteMany({ where: { id: { in: exps } } });
    await tx.property.deleteMany({ where: { id: { in: props } } });
    await tx.quoteRequest.updateMany({ where: { userId: { in: users } }, data: { userId: null } });
    await tx.banner.deleteMany({ where: { title: { in: BANNERS } } });
    await tx.user.deleteMany({ where: { id: { in: users } } });
  });
  console.log(
    `Vitrine removida: ${props.length} hospedagens, ${exps.length} experiências, ${kits.length} kits, ` +
      `${bookings.length} reservas de teste e ${users.length} contas de teste.`,
  );
}

main().finally(() => db.$disconnect());
