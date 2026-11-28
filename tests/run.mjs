// Prepara um banco de TESTE separado (prisma/test.db), roda migrações + seed e executa os testes.
// Nunca toca no banco da aplicação.
import { execSync } from "node:child_process";
import { rmSync } from "node:fs";

const env = { ...process.env, DATABASE_URL: "file:./prisma/test.db" };
const run = (cmd) => execSync(cmd, { stdio: "inherit", env });

for (const f of ["prisma/test.db", "prisma/test.db-journal"]) rmSync(f, { force: true });
run("npx prisma migrate deploy");
run("npx tsx prisma/seed.ts");
run("npx tsx --conditions=react-server --test tests/*.test.mts");
