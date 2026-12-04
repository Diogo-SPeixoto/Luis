// Contas de teste da vitrine (npm run vitrine:criar), com entrada por um clique na tela de login.
// Ligado no site publicado só com DEMO_LOGIN=1; no computador de desenvolvimento, sempre.
export const DEMO_ACCOUNTS = {
  guest: "hospede@natureexplore.com",
  owner: "proprietario@natureexplore.com",
  admin: "admin@natureexplore.com",
} as const;

export function demoLoginEnabled() {
  return process.env.DEMO_LOGIN === "1" || process.env.NODE_ENV !== "production";
}
