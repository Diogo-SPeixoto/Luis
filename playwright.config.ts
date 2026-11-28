import { defineConfig, devices } from "@playwright/test";

// Testes de ponta a ponta no navegador. Usam um banco SEPARADO (prisma/e2e.db),
// recriado a cada execução: nunca tocam no banco da aplicação.
//   npm run build && npm run test:e2e

const PORT = 3100;

export default defineConfig({
  testDir: "tests/e2e",
  globalSetup: "./tests/e2e/global-setup.ts",
  fullyParallel: false,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure", locale: "pt-BR" },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
    { name: "celular", use: { ...devices["Pixel 7"] }, grep: /@mobile/ },
  ],
  webServer: {
    command: `npx next start -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: { DATABASE_URL: "file:./prisma/e2e.db", SITE_URL: `http://localhost:${PORT}` },
  },
});
