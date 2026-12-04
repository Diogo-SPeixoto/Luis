import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import Database from "better-sqlite3";

// Fluxos completos no navegador (banco prisma/e2e.db, recriado a cada execução).
test.describe.configure({ mode: "serial" });

const sql = () => new Database("prisma/e2e.db");
const iso = (d: Date) => d.toISOString().replace("Z", "+00:00");
const DAY = 86_400_000;

async function login(page: Page, email: string) {
  await page.goto("/entrar");
  await page.locator('input[name="email"]').fill(email);
  await page.locator('input[name="password"]').fill("demo123");
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL((u) => !u.pathname.startsWith("/entrar"));
}

async function setLanguage(page: Page, lang: "PT" | "EN") {
  await page.getByRole("group", { name: /Idioma|Language/ }).getByRole("button", { name: new RegExp(lang === "EN" ? "English" : "Português") }).click();
}

/** Abre o calendário e escolhe dois dias livres (índices na lista de dias habilitados). */
async function pickRange(page: Page, opener: () => Promise<void>, a = 12, b = 14) {
  await opener();
  const days = page.locator(".rdp-day_button:not([disabled])");
  await days.nth(a).click();
  await days.nth(b).click();
}

async function chooseOrigin(page: Page, typed: string, option: RegExp) {
  const input = page.getByRole("combobox");
  await input.fill(typed);
  await page.getByRole("option", { name: option }).first().click();
}

const noHorizontalScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

// ---------------- Idioma ----------------

test("idioma: alterna PT/EN, mantém a preferência e não apaga o formulário", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator("header").getByRole("link", { name: "Hospedagens" }).first()).toBeVisible();

  // Preenche o simulador antes de trocar o idioma
  await chooseOrigin(page, "Diamant", /Diamantina/);
  await page.getByRole("button", { name: /Quem vai/ }).click();
  await page.getByRole("button", { name: "Aumentar" }).click();

  await setLanguage(page, "EN");
  await expect(page.locator("header").getByRole("link", { name: "Stays" }).first()).toBeVisible();
  await expect(page.getByText("Which city are you leaving from?")).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveValue("Diamantina - MG"); // não reiniciou
  await expect(page.getByText("3 people")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("lang", "en");

  // Preferência mantida em nova visita
  await page.reload();
  await expect(page.locator("header").getByRole("link", { name: "Stays" }).first()).toBeVisible();
  for (const path of ["/hospedagens", "/experiencias", "/kits", "/clube", "/comunidade", "/comunidade/regulamento", "/entrar", "/cadastro"]) {
    await page.goto(path);
    await expect(page.locator("main")).not.toContainText("Algo deu errado");
  }
  await page.goto("/experiencias");
  await expect(page.getByRole("heading", { name: "Nature experiences" })).toBeVisible();
  await page.goto("/clube");
  await expect(page.getByRole("heading", { name: "A different home every month" })).toBeVisible();

  await setLanguage(page, "PT");
  await expect(page.getByRole("heading", { name: "Uma casa diferente a cada mês" })).toBeVisible();
});

// ---------------- Simulador da página inicial ----------------

test("simulador: validações, homônimos e envio com cidade de origem", async ({ page }) => {
  await page.goto("/");
  const submit = page.getByRole("button", { name: "Buscar" });

  // Campo obrigatório vazio
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("Escolha a cidade de onde vocês vão sair");
  expect(page.url()).not.toContain("/hospedagens");

  // Texto digitado sem escolher da lista também não vale
  await page.getByRole("combobox").fill("Cidade Inexistente");
  await expect(page.getByText("Nenhuma cidade encontrada")).toBeVisible();
  await submit.click();
  await expect(page.getByRole("alert")).toBeVisible();

  // Homônimos: mesma cidade em estados diferentes aparece separada, com a UF
  await page.getByRole("combobox").fill("Bom Jesus");
  const options = page.getByRole("option");
  await expect(options.first()).toBeVisible();
  const labels = await options.allInnerTexts();
  const exact = labels.filter((l) => /^Bom Jesus\s*[A-Z]{2}$/.test(l.replace(/\s+/g, " ").trim()));
  expect(new Set(exact.map((l) => l.trim().slice(-2))).size).toBeGreaterThanOrEqual(3);

  // Escolhe, troca de ideia (altera) e escolhe outra
  await page.getByRole("option", { name: /Bom Jesus.*PI/ }).first().click();
  await expect(page.getByRole("combobox")).toHaveValue("Bom Jesus - PI");
  await page.getByRole("button", { name: "Limpar cidade" }).click();
  await chooseOrigin(page, "belo horiz", /Belo Horizonte/);
  await expect(page.getByRole("combobox")).toHaveValue("Belo Horizonte - MG");

  // Só a chegada escolhida: pede a saída
  await page.getByRole("button", { name: /Datas/ }).click();
  await page.locator(".rdp-day_button:not([disabled])").nth(10).click();
  await submit.click();
  await expect(page.getByRole("alert")).toContainText("data de saída");

  // Datas completas + 4 pessoas → envia
  await page.locator(".rdp-day_button:not([disabled])").nth(12).click();
  await page.getByRole("button", { name: "Pronto" }).click();
  await page.getByRole("button", { name: /Quem vai/ }).click();
  await page.getByRole("button", { name: "Aumentar" }).click();
  await page.getByRole("button", { name: "Aumentar" }).click();
  await submit.click();
  await page.waitForURL(/\/hospedagens\?/);
  const url = new URL(page.url());
  expect(url.searchParams.get("cidade")).toBe("sao-goncalo-do-rio-preto");
  expect(url.searchParams.get("hospedes")).toBe("4");
  expect(url.searchParams.get("checkIn")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  expect(url.searchParams.get("checkOut")! > url.searchParams.get("checkIn")!).toBe(true);
  await expect(page.getByText(/disponíveis de/)).toBeVisible();

  // Registro no banco (origem ≠ destino)
  const db = sql();
  const row = db.prepare("select * from QuoteRequest order by createdAt desc limit 1").get() as Record<string, unknown>;
  db.close();
  expect(row.originCity).toBe("Belo Horizonte");
  expect(row.originState).toBe("MG");
  expect(row.originIbge).toBe(3106200);
  expect(row.destinationSlug).toBe("sao-goncalo-do-rio-preto");
  expect(row.guests).toBe(4);

  // A origem segue para a página da casa (pedido de reserva pré-preenchido e distância)
  await page.locator('a[href^="/hospedagens/"]').first().click();
  await expect(page.locator('input[name="origin"]')).toHaveValue("Belo Horizonte - MG");
  await expect(page.getByText(/Saindo de Belo Horizonte - MG/).first()).toBeVisible();

  // Reenvio: nova busca, nova solicitação registrada
  await page.goto("/");
  await expect(page.getByRole("combobox")).toHaveValue("Belo Horizonte - MG"); // lembra a última origem
  await page.getByRole("button", { name: "Buscar" }).click();
  await page.waitForURL(/\/hospedagens\?/);
  const db2 = sql();
  expect((db2.prepare("select count(*) n from QuoteRequest").get() as { n: number }).n).toBe(2);
  db2.close();
});

test("simulador em inglês: mensagens e envio", async ({ page }) => {
  await page.goto("/");
  await setLanguage(page, "EN");
  await page.getByRole("button", { name: "Search" }).click();
  await expect(page.getByRole("alert")).toContainText("Choose the city you're leaving from");
  await chooseOrigin(page, "São Paulo", /São Paulo/);
  await page.getByRole("button", { name: "Search" }).click();
  await page.waitForURL(/\/hospedagens\?/);
  await expect(page.getByText(/\d+ stays?/).first()).toBeVisible();
  const db = sql();
  const row = db.prepare("select * from QuoteRequest order by createdAt desc limit 1").get() as Record<string, unknown>;
  db.close();
  expect(row.locale).toBe("en");
  expect(row.originState).toBe("SP");
  await setLanguage(page, "PT");
});

test("admin vê as buscas com a cidade de origem", async ({ page }) => {
  await login(page, "admin@natureexplore.com");
  await page.goto("/admin/origens");
  await expect(page.getByRole("heading", { name: "Buscas pelo simulador da página inicial" })).toBeVisible();
  await expect(page.getByRole("cell", { name: /Belo Horizonte - MG/ }).first()).toBeVisible();
  await expect(page.getByRole("cell", { name: /São Paulo - SP/ }).first()).toBeVisible();
});

// ---------------- Comunidade: indicação ponta a ponta ----------------

let code = "";
let propertyPath = "";
const referredEmail = `indicado-${Date.now()}@teste.local`;

test("comunidade: adesão do Explorador e link exclusivo", async ({ page }) => {
  await login(page, "hospede@natureexplore.com");
  await page.goto("/comunidade");
  await page.getByRole("button", { name: "Quero participar" }).click();
  // Sem aceitar o regulamento o navegador bloqueia (campo obrigatório)
  await expect(page).toHaveURL(/\/comunidade$/);
  await page.getByLabel(/Li e aceito o regulamento/).check();
  await page.getByRole("button", { name: "Quero participar" }).click();
  await page.waitForURL(/\/minha-comunidade/);
  const text = await page.getByText(/Seu código: /).innerText();
  code = text.replace(/.*Seu código:\s*/, "").trim();
  expect(code).toMatch(/^[A-Z2-9]{6}$/);
  await expect(page.locator("svg").filter({ has: page.locator("path") }).first()).toBeVisible(); // QR Code
  await expect(page.getByRole("link", { name: "Enviar no WhatsApp" })).toHaveAttribute("href", /wa\.me/);

  // Autoindicação: clique no próprio link não conta
  await page.goto(`/c/${code}`);
  await page.goto("/minha-comunidade");
  await expect(page.getByText("Cliques nos links").locator("..")).toContainText("0");
});

test("comunidade: clique, cadastro e reserva indicada geram comissão pendente", async ({ browser }) => {
  const visitor: BrowserContext = await browser.newContext({ locale: "pt-BR" });
  const page = await visitor.newPage();
  await page.goto("/hospedagens");
  propertyPath = (await page.locator('a[href^="/hospedagens/"]').first().getAttribute("href"))!.split("?")[0];

  await page.goto(`/c/${code}?para=${encodeURIComponent(propertyPath)}&o=qr`);
  await expect(page).toHaveURL(new RegExp(propertyPath));

  // Cadastro
  await page.goto(`/cadastro?next=${encodeURIComponent(propertyPath)}`);
  await page.locator('input[name="name"]').fill("Bruna Indicada Teste");
  await page.locator('input[name="email"]').fill(referredEmail);
  await page.locator('input[name="password"]').fill("segredo123");
  await page.locator('form button[type="submit"]').click();
  await page.waitForURL(new RegExp(propertyPath));

  // Pedido de reserva com datas futuras
  await pickRange(page, () => page.getByRole("button", { name: /Chegada/ }).click(), 40, 42);
  await page.locator('input[name="origin"]').fill("Curitiba - PR");
  await page.getByRole("button", { name: "Pedir reserva" }).click();
  await expect(page.getByRole("heading", { name: "Pedido enviado!" })).toBeVisible();
  await visitor.close();

  const db = sql();
  const c = db
    .prepare("select c.*, b.totalPrice from Commission c join Booking b on b.id=c.bookingId join User u on u.id=b.guestId where u.email=?")
    .get(referredEmail) as Record<string, number | string>;
  db.close();
  expect(c.status).toBe("PENDENTE");
  expect(c.rateBps).toBe(450);
  expect(c.attributionSource).toBe("CLIQUE");
});

test("comunidade: liberação após estadia concluída + pagamento validado, Pix e conversão", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  // Admin aceita o pedido e valida o pagamento
  await login(page, "admin@natureexplore.com");
  await page.goto("/admin/reservas?status=PENDENTE");
  const row = page.locator("div.flex.flex-col.gap-4.p-5").filter({ hasText: "Bruna Indicada Teste" });
  await row.getByRole("button", { name: "Aceitar" }).click();
  await page.goto("/admin/reservas?status=CONFIRMADA");
  const confirmed = page.locator("div.flex.flex-col.gap-4.p-5").filter({ hasText: "Bruna Indicada Teste" });
  await expect(confirmed).toContainText("Indicação:");
  await confirmed.getByRole("button", { name: "Validar pagamento" }).click();
  await expect(confirmed).toContainText("validado");

  // A estadia ainda é futura: comissão continua pendente
  let db = sql();
  const booking = db.prepare("select b.id, b.totalPrice from Booking b join User u on u.id=b.guestId where u.email=?").get(referredEmail) as { id: string; totalPrice: number };
  expect((db.prepare("select status from Commission where bookingId=?").get(booking.id) as { status: string }).status).toBe("PENDENTE");
  // Simula o fim da estadia (datas no passado)
  db.prepare("update Booking set checkIn=?, checkOut=? where id=?").run(iso(new Date(Date.now() - 6 * DAY)), iso(new Date(Date.now() - 4 * DAY)), booking.id);
  db.close();

  // Participante vê a comissão disponível
  await page.context().clearCookies();
  await login(page, "hospede@natureexplore.com");
  await page.goto("/minha-comunidade");
  await expect(page.getByRole("heading", { name: "Comissões disponíveis" })).toBeVisible();
  db = sql();
  const c = db.prepare("select * from Commission where bookingId=?").get(booking.id) as { status: string; amount: number; baseAmount: number };
  db.close();
  expect(c.status).toBe("DISPONIVEL");
  expect(c.amount).toBe(Math.round((c.baseAmount * 450) / 10000));
  await expect(page.getByText("Cliques nos links").locator("..")).toContainText("1"); // clique via QR
  await expect(page.getByText("Pessoas indicadas").locator("..")).toContainText("1");

  // Pix: exige chave → cadastra → solicita
  await page.locator('select[name="type"]').selectOption("EMAIL");
  await page.locator('input[name="key"]').fill("nao-e-email");
  await page.getByRole("button", { name: "Salvar chave Pix" }).click();
  await expect(page.getByText("Informe uma chave Pix válida")).toBeVisible();
  await page.locator('input[name="key"]').fill("ana.pix@teste.local");
  await page.getByRole("button", { name: "Salvar chave Pix" }).click();
  await expect(page.getByText("Chave Pix salva.")).toBeVisible();
  await page.getByRole("button", { name: /Pedir Pix de/ }).click();
  await expect(page.getByRole("heading", { name: "Pedidos de Pix" })).toBeVisible();

  // Admin paga com comprovante
  await page.context().clearCookies();
  await login(page, "admin@natureexplore.com");
  await page.goto("/admin/comunidade/financeiro?aba=saques");
  await page.locator('input[name="receipt"]').first().fill("E2E-PIX-0001");
  await page.getByRole("button", { name: "Marcar como pago" }).first().click();
  await expect(page.getByText("Comprovante: E2E-PIX-0001")).toBeVisible();
  db = sql();
  expect((db.prepare("select status from Commission where bookingId=?").get(booking.id) as { status: string }).status).toBe("PAGO");
  db.close();
});

test("comunidade: campanha com bônus, conversão em créditos e uso combinado no checkout", async ({ page, browser }) => {
  page.on("dialog", (d) => d.accept());
  // Admin cria a campanha (3%, 180 dias)
  await login(page, "admin@natureexplore.com");
  await page.goto("/admin/comunidade/campanhas/nova");
  await page.locator('input[name="name"]').fill("Campanha E2E");
  await page.locator('textarea[name="description"]').fill("Bônus de teste para reservas indicadas.");
  await page.locator('input[name="endsAt"]').fill(new Date(Date.now() + 60 * DAY).toISOString().slice(0, 10));
  await page.getByRole("button", { name: "Criar campanha" }).click();
  await page.waitForURL(/\/admin\/comunidade\/campanhas\/c/);

  const db = sql();
  const guest = db.prepare("select id from User where email=?").get(referredEmail) as { id: string };
  const member = db.prepare("select m.id, m.userId from CommunityMember m join User u on u.id=m.userId where u.email='hospede@natureexplore.com'").get() as { id: string; userId: string };
  const campaign = db.prepare("select id from Campaign where name='Campanha E2E'").get() as { id: string };
  db.close();
  expect(guest && member && campaign).toBeTruthy();

  // Reserva indicada do mesmo cliente (via link, em outro navegador)
  const ctx = await browser.newContext({ locale: "pt-BR" });
  const g = await ctx.newPage();
  await g.goto(`/c/${code}?para=${encodeURIComponent(propertyPath)}`);
  await g.goto("/entrar");
  await g.locator('input[name="email"]').fill(referredEmail);
  await g.locator('input[name="password"]').fill("segredo123");
  await g.locator('form button[type="submit"]').click();
  await g.waitForURL((u) => !u.pathname.startsWith("/entrar"));
  await g.goto(propertyPath);
  await pickRange(g, () => g.getByRole("button", { name: /Chegada/ }).click(), 50, 53);
  await g.locator('input[name="origin"]').fill("Curitiba - PR");
  await g.getByRole("button", { name: "Pedir reserva" }).click();
  await expect(g.getByRole("heading", { name: "Pedido enviado!" })).toBeVisible();
  await ctx.close();

  const db2 = sql();
  const b2 = db2
    .prepare("select b.id from Booking b where b.guestId=? and b.status='PENDENTE' order by b.createdAt desc limit 1")
    .get(guest.id) as { id: string };
  expect((db2.prepare("select campaignId from Commission where bookingId=?").get(b2.id) as { campaignId: string }).campaignId).toBe(campaign.id);
  db2.prepare("update Booking set status='CONFIRMADA', paymentStatus='VALIDADO', checkIn=?, checkOut=? where id=?").run(
    iso(new Date(Date.now() - 9 * DAY)),
    iso(new Date(Date.now() - 6 * DAY)),
    b2.id,
  );
  db2.close();

  // Participante: comissão liberada + bônus com validade; converte a comissão
  await page.context().clearCookies();
  await login(page, "hospede@natureexplore.com");
  await page.goto("/minha-comunidade");
  await expect(page.getByText(/vencem em/).first()).toBeVisible(); // lote de bônus com vencimento
  await page.getByRole("button", { name: "Converter em Créditos" }).first().click();
  await expect(page.getByText("Nenhuma comissão disponível agora.")).toBeVisible();

  const db3 = sql();
  const credits = (db3.prepare("select coalesce(sum(remaining),0) s from CreditLot where userId=?").get(member.userId) as { s: number }).s;
  const bonus = (db3.prepare("select coalesce(sum(remaining),0) s, max(expiresAt) e from BonusLot where userId=? and status='ATIVO'").get(member.userId) as { s: number; e: string });
  db3.close();
  expect(credits).toBeGreaterThan(0);
  expect(bonus.s).toBeGreaterThan(0);
  const days = Math.round((new Date(bonus.e).getTime() - Date.now()) / DAY);
  expect(days).toBeGreaterThanOrEqual(179);

  // Checkout: usa o máximo da carteira, paga o resto
  await page.goto(propertyPath);
  await pickRange(page, () => page.getByRole("button", { name: /Chegada/ }).click(), 60, 62);
  await page.locator('input[name="origin"]').fill("Belo Horizonte - MG");
  await expect(page.getByText("Carteira Nature")).toBeVisible();
  await page.getByRole("button", { name: "Usar o máximo" }).click();
  await expect(page.getByText("A pagar")).toBeVisible();
  await page.getByRole("button", { name: "Pedir reserva" }).click();
  await expect(page.getByText(/da sua carteira Nature ficam reservados/)).toBeVisible();

  const db4 = sql();
  const used = db4
    .prepare("select id, walletCreditUsed, walletBonusUsed, totalPrice from Booking where guestId=? order by createdAt desc limit 1")
    .get(member.userId) as { id: string; walletCreditUsed: number; walletBonusUsed: number; totalPrice: number };
  db4.close();
  expect(used.walletBonusUsed).toBe(bonus.s); // bônus (com vencimento) consumido primeiro
  expect(used.walletCreditUsed).toBe(credits);
  expect(used.totalPrice * 100).toBeGreaterThan(used.walletBonusUsed + used.walletCreditUsed); // resto em pagamento convencional

  // Cancelamento devolve à carteira, na mesma origem
  await page.goto("/minhas-viagens");
  await page.getByRole("button", { name: "Cancelar" }).first().click();
  await expect(page.getByText("Cancelada").first()).toBeVisible();
  const db5 = sql();
  const back = (db5.prepare("select coalesce(sum(remaining),0) s from CreditLot where userId=?").get(member.userId) as { s: number }).s;
  const backBonus = (db5.prepare("select coalesce(sum(remaining),0) s from BonusLot where userId=? and status='ATIVO'").get(member.userId) as { s: number }).s;
  db5.close();
  expect(back).toBe(credits);
  expect(backBonus).toBe(bonus.s);
});

test("admin: gestão de participantes, financeiro, regras e auditoria", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await login(page, "admin@natureexplore.com");
  await page.goto("/admin/comunidade");
  await expect(page.getByRole("heading", { name: "Quem mais gera reservas" })).toBeVisible();
  await expect(page.getByRole("cell", { name: /Ana/ }).first()).toBeVisible();

  await page.goto("/admin/comunidade/participantes?q=hospede");
  await page.locator('a[href^="/admin/comunidade/participantes/c"]').first().click();
  await page.getByRole("button", { name: "Aprovar como Criador" }).click();
  await expect(page.getByText("Criador Parceiro").first()).toBeVisible();
  await page.getByRole("button", { name: "Suspender", exact: true }).click();
  await expect(page.getByRole("button", { name: "Reativar" })).toBeVisible();
  await page.getByRole("button", { name: "Reativar" }).click();

  for (const path of ["/admin/comunidade/financeiro?aba=comissoes", "/admin/comunidade/financeiro?aba=bonus", "/admin/comunidade/financeiro?aba=movimentacoes", "/admin/comunidade/campanhas", "/admin/comunidade/configuracoes", "/admin/comunidade/auditoria"]) {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
  }
  await expect(page.getByText("CRIADOR_APROVADO").first()).toBeVisible();

  const csv = await page.request.get("/admin/comunidade/exportar?tipo=comissoes");
  expect(csv.status()).toBe(200);
  expect(await csv.text()).toContain("base_elegivel");
});

test("rota de rotina exige segredo", async ({ request }) => {
  const res = await request.post("/api/comunidade/rotina");
  expect(res.status()).toBe(401);
});

// ---------------- Celular ----------------

test("celular @mobile: home, simulador, comunidade e reserva sem rolagem horizontal", async ({ page }) => {
  await page.goto("/");
  expect(await noHorizontalScroll(page)).toBe(true);
  await chooseOrigin(page, "Recife", /Recife/);
  await setLanguage(page, "EN");
  await expect(page.getByRole("combobox")).toHaveValue("Recife - PE");
  await page.getByRole("button", { name: "Search" }).click();
  await page.waitForURL(/\/hospedagens\?/);
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.locator('a[href^="/hospedagens/"]').first().click();
  expect(await noHorizontalScroll(page)).toBe(true);
  await page.goto("/comunidade");
  expect(await noHorizontalScroll(page)).toBe(true);
  await login(page, "hospede@natureexplore.com");
  await page.goto("/minha-comunidade");
  await expect(page.getByText("Your wallet")).toBeVisible();
  expect(await noHorizontalScroll(page)).toBe(true);
  await setLanguage(page, "PT");
});
