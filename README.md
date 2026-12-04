# Nature Explore — demo

Plataforma de hospedagens com curadoria e experiências na natureza, começando por **São Gonçalo do Rio Preto (MG)**.
Pilares: **Viagem, Conexão e Sustentabilidade**, com foco em viagens de carro em família.

## Como rodar

Requisitos: Node.js 20+ e um banco Postgres (Supabase).

```bash
npm install
cp .env.example .env          # no Windows (PowerShell): Copy-Item .env.example .env
                              # preencha DATABASE_URL e DIRECT_URL com os dados do Supabase
npm run db:deploy             # cria as tabelas
npm run admin:create          # cria a conta de administrador (ADMIN_EMAIL, ADMIN_PASSWORD)
npm run dev                   # http://localhost:3000
```

> No npm 11+, se a instalação avisar sobre "install scripts", libere os pacotes:
> `npm install-scripts approve prisma @prisma/engines esbuild` e rode `npm rebuild`.

### Vitrine (casas e contas de teste no site publicado)

- `npm run vitrine:criar`: cria 8 hospedagens (6 publicadas, 1 em curadoria, 1 rascunho), 6 experiências, 3 kits,
  banners, planos do clube e contas de teste: `admin@`, `proprietario@`, `joao@`, `hotel@` e `hospede@natureexplore.com`.
  A senha é a de `DEMO_PASSWORD` no `.env`. Não apaga nada e não cria reservas, avaliações nem assinantes fictícios.
- `npm run vitrine:remover`: apaga tudo isso de novo (cidade, categorias e planos ficam). **Rode antes de abrir o site ao público.**
  Se alguma pessoa real tiver reserva ou indicação ligada à vitrine, o script para sem apagar nada.
- Login com um clique nas contas de teste (Hóspede, Proprietária, Administração): aparece no site publicado só com `DEMO_LOGIN=1` na Vercel (sempre no computador de desenvolvimento). **Desligue antes de abrir o site ao público:** `npx vercel env rm DEMO_LOGIN production` e publique de novo.

### Dados de demonstração

`npm run db:seed` cria pessoas, casas e reservas **fictícias**. Ele só roda com `SEED_DEMO=1`
e deve ser usado apenas em um banco de testes, **nunca no banco de produção**.

## Publicação (Vercel + Supabase)

- Variáveis na Vercel: `DATABASE_URL` (pooler de transação, porta 6543), `DIRECT_URL` (pooler de sessão, porta 5432) e `SESSION_SECRET`.
- O `vercel.json` roda `prisma migrate deploy` antes do `next build`: as migrações novas são aplicadas a cada publicação.

## Contas da demo (senha `demo123`, só no banco de demonstração)

| Perfil | E-mail | O que vê |
|---|---|---|
| Hóspede | hospede@natureexplore.com | Busca, página da casa, pedido de reserva com experiências, minhas viagens, favoritos. É membro do **Família Nature** (clube) |
| Proprietária | proprietario@natureexplore.com | `/proprietario`: visualizações, pedidos, receita, ocupação, calendário, aceitar/recusar, sugerir alteração |
| Administração | admin@natureexplore.com | `/admin`: curadoria, hospedagens (quartos, suítes, fotos), experiências, kits, reservas, origem dos hóspedes, clube, página inicial, categorias e usuários |

A tela de login tem atalhos para preencher cada conta.

## Como funciona

- **Curadoria:** toda hospedagem nasce como *Rascunho* → *Em curadoria* → *Publicado* (ou *Pausado*). Só publica com visita e fotos marcadas no checklist. Com 3+ práticas sustentáveis, ganha o selo.
- **Reserva:** o hóspede escolhe datas, pessoas, experiências e kits, e envia um **pedido** (sem pagamento). O proprietário (ou o admin) aceita ou recusa; datas confirmadas ficam bloqueadas no calendário.
- **Métricas do proprietário:** cada visita à página de uma casa publicada conta uma visualização.
- **Fotos e vídeos:** o admin envia do computador ou da galeria do celular (fotos são reduzidas no navegador antes do envio) ou cola um link. Os arquivos ficam na pasta `uploads/` e são servidos em `/uploads/...`. Vídeos aceitam YouTube, Vimeo ou arquivo MP4/MOV/WebM.
- **Quartos:** cada hospedagem tem a composição dos quartos (casal, solteiro, beliche, sofá-cama) e quais são suítes. A listagem tem o filtro "Com suíte".
- **Categorias:** tipos de hospedagem (casa, chalé, motorhome…) e de experiência (caiaque, mergulho…) são criados em `/admin/categorias`.
- **Página inicial:** banners do carrossel, faixas promocionais e textos das seções são editados em `/admin/pagina-inicial`.
- **Cidade de origem:** o hóspede informa de onde sai no pedido de reserva (ou na página da casa). A página mostra a distância e o tempo estimado de carro (linha reta × fator de estrada, sem API externa) e o admin acompanha em `/admin/origens`.
- **Clube Nature (assinatura):** três planos. *Clube Raiz* (R$ 39, só descontos), *Escapadas* (R$ 590, 2 noites/mês de domingo a quinta, casas até R$ 500, crédito vale só no mês) e *Família Nature* (R$ 890, fins de semana, todas as casas, crédito acumula 1 mês). Cada escapada é numa casa diferente (passaporte). O anfitrião recebe um repasse da diária nas noites do clube. Na demo a assinatura é ativada sem cobrança. Planos e regras são editados em `/admin/clube`.

## Tecnologia

- Next.js 16 (App Router, Server Components, Server Actions, Cache Components) + TypeScript + Tailwind CSS 4
- Prisma 7 + Postgres (Supabase), com o adapter `@prisma/adapter-pg` em `src/lib/db.ts`.
- Login próprio: senha com bcrypt e sessão em cookie JWT (`jose`). `src/proxy.ts` faz a checagem rápida por perfil; cada página e ação confere de novo no servidor.

## Onde mexer

| O quê | Arquivo |
|---|---|
| Nome, pilares | `src/lib/brand.ts` |
| Cores e fonte | `src/app/globals.css`, `src/app/layout.tsx` |
| Comodidades, práticas sustentáveis, categorias, etapas | `src/lib/constants.ts` |
| Modelo de dados | `prisma/schema.prisma` |
| Dados de exemplo | `prisma/seed.ts` |
| Textos em português e inglês | `src/i18n/dictionaries/pt.ts` e `en.ts` |
| Regras da Comunidade (cálculos) | `src/lib/community/calc.ts` |
| Serviços da Comunidade (carteira, comissões, campanhas) | `src/lib/community/service.ts` |
| Regulamento da Comunidade (rascunho) | `src/lib/community/terms.ts` |

## Idioma (PT | EN)

- Seletor **PT | EN** no cabeçalho. A escolha fica no cookie `ne_lang` (1 ano); português é o padrão. As URLs são as mesmas nos dois idiomas.
- Textos da interface ficam em dicionários tipados (`src/i18n/dictionaries`): o inglês precisa ter exatamente as mesmas chaves do português (o TypeScript confere). Nada é traduzido automaticamente.
- Servidor: `getI18n()` (`src/i18n/server.ts`). Navegador: `useI18n()` (`src/i18n/client.tsx`).
- A troca de idioma atualiza a página no lugar (`router.refresh`), sem remontar os componentes: o que já foi digitado em formulários continua lá.
- Conteúdo cadastrado no admin (nomes e descrições de hospedagens, experiências, banners) aparece como foi cadastrado. Comodidades, práticas sustentáveis e as categorias iniciais têm tradução; os textos editáveis da home usam a tradução padrão em inglês. O painel administrativo continua em português.

## Simulador da página inicial e cidade de origem

- Campo **“De qual cidade você está saindo?”** com sugestões de todos os 5.571 municípios do IBGE (`src/data/municipios-ibge.json`), sempre com a UF. A seleção guarda o código IBGE, então municípios com o mesmo nome em estados diferentes não se confundem.
- Ao buscar, o servidor valida (cidade escolhida na lista, datas completas e coerentes, 1 a 16 pessoas), registra a solicitação na tabela `QuoteRequest` e leva às hospedagens disponíveis. A cidade de origem também passa a pré-preencher o pedido de reserva.
- A equipe vê as buscas em `/admin/origens` → “Buscas pelo simulador da página inicial”.
- Não há cálculo de transporte nem de distância no simulador. A página da casa continua mostrando a estimativa já existente, só para as cidades com coordenadas em `src/lib/geo.ts`.

## Nature Explore Comunidade (indicações e recompensas)

- **Participar:** `/comunidade` (qualquer conta). Painel do participante: `/minha-comunidade`. Regulamento: `/comunidade/regulamento` (**rascunho para revisão jurídica**).
- **Link exclusivo:** `/c/CODIGO?para=/hospedagens/casa` (QR Code: `&o=qr`; WhatsApp: `&o=wa`). O clique é registrado sem IP, o cookie vale pela janela de atribuição (30 dias por padrão) e a pessoa vai para a página indicada.
- **Atribuição (regra única):** vale o último clique válido no navegador; sem ele, vale o link pelo qual a pessoa criou a conta (se o clique estiver dentro da janela). Sem autoindicação. Uma comissão por reserva (garantido no banco).
- **Comissão:** 4,5% do valor elegível (diárias pagas, sem limpeza, extras ou valores pagos com a carteira). Taxa e base ficam gravadas na comissão. Ela fica *pendente* até a estadia acabar **e** o admin validar o pagamento em `/admin/reservas`; reembolsos parciais recalculam proporcionalmente; cancelamentos zeram.
- **Carteira, com três saldos separados:** comissão em dinheiro (Pix, sem vencimento), Créditos Nature (conversão voluntária 1:1, sem vencimento, não sacáveis) e Bônus Nature (campanhas, com validade). No pedido de reserva, o hóspede usa Créditos/Bônus (bônus que vencem antes primeiro) junto com o pagamento convencional; recusa ou cancelamento devolve cada valor à sua origem.
- **Admin:** `/admin/comunidade` (indicadores, participantes, financeiro com exportação CSV, campanhas, regras/elegibilidade por hospedagem e auditoria).
- **Rotina diária** (libera comissões, vence bônus, registra avisos de 30/7 dias, promove Embaixadores): roda ao abrir os painéis e também por `POST /api/comunidade/rotina` com `Authorization: Bearer $CRON_SECRET` (defina `CRON_SECRET` no `.env` e agende no seu provedor).
- Variáveis opcionais: `SITE_URL` (endereço público usado nos links/QR Codes) e `CRON_SECRET`.

## Testes

```bash
npm test             # regras da Comunidade (banco separado prisma/test.db)
npm run build
npm run test:e2e     # navegador: idioma, simulador, indicação, carteira, admin, celular (banco separado prisma/e2e.db)
```

Na primeira vez, instale o navegador dos testes: `npx playwright install chromium`.
