# Natura Explore — demo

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

### Dados de demonstração

`npm run db:seed` cria pessoas, casas e reservas **fictícias**. Ele só roda com `SEED_DEMO=1`
e deve ser usado apenas em um banco de testes, **nunca no banco de produção**.

## Publicação (Vercel + Supabase)

- Variáveis na Vercel: `DATABASE_URL` (pooler de transação, porta 6543), `DIRECT_URL` (pooler de sessão, porta 5432) e `SESSION_SECRET`.
- O `vercel.json` roda `prisma migrate deploy` antes do `next build`: as migrações novas são aplicadas a cada publicação.

## Contas da demo (senha `demo123`, só no banco de demonstração)

| Perfil | E-mail | O que vê |
|---|---|---|
| Hóspede | hospede@naturaexplore.com | Busca, página da casa, pedido de reserva com experiências, minhas viagens, favoritos. É membro do **Família Natura** (clube) |
| Proprietária | proprietario@naturaexplore.com | `/proprietario`: visualizações, pedidos, receita, ocupação, calendário, aceitar/recusar, sugerir alteração |
| Administração | admin@naturaexplore.com | `/admin`: curadoria, hospedagens (quartos, suítes, fotos), experiências, kits, reservas, origem dos hóspedes, clube, página inicial, categorias e usuários |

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
- **Clube Natura (assinatura):** três planos. *Clube Raiz* (R$ 39, só descontos), *Escapadas* (R$ 590, 2 noites/mês de domingo a quinta, casas até R$ 500, crédito vale só no mês) e *Família Natura* (R$ 890, fins de semana, todas as casas, crédito acumula 1 mês). Cada escapada é numa casa diferente (passaporte). O anfitrião recebe um repasse da diária nas noites do clube. Na demo a assinatura é ativada sem cobrança. Planos e regras são editados em `/admin/clube`.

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
