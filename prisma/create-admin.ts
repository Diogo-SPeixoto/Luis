// Cria (ou promove) a conta de administrador. Não cria nenhum outro dado.
// Uso: ADMIN_NAME="..." ADMIN_EMAIL="..." ADMIN_PASSWORD="..." npm run admin:create
import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";

const name = process.env.ADMIN_NAME?.trim() || "Equipe Nature Explore";
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD ?? "";

if (!email || password.length < 10) {
  console.error("Informe ADMIN_EMAIL e ADMIN_PASSWORD (mínimo de 10 caracteres).");
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

async function main() {
  const passwordHash = await bcrypt.hash(password, 10);
  const user = await db.user.upsert({
    where: { email: email! },
    update: { role: "ADMIN", passwordHash },
    create: { name, email: email!, passwordHash, role: "ADMIN" },
  });
  console.log(`Administrador pronto: ${user.email}`);
}

main().finally(() => db.$disconnect());
