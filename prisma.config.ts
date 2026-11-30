import "dotenv/config";
import { defineConfig } from "prisma/config";

// Migrações usam a conexão direta/sessão (DIRECT_URL, porta 5432 no Supabase).
// O site usa DATABASE_URL (pooler de transação, porta 6543) em src/lib/db.ts.
export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
    seed: "tsx prisma/seed.ts",
  },
  datasource: {
    url: process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? "",
  },
});
