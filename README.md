# Natura Explore — demo

Plataforma de hospedagens com curadoria e experiências na natureza, começando por **São Gonçalo do Rio Preto (MG)**.
Pilares: **Viagem, Conexão e Sustentabilidade**, com foco em viagens de carro em família.

## Como rodar

Requisitos: Node.js 20+.

```bash
npm install
cp .env.example .env          # no Windows (PowerShell): Copy-Item .env.example .env
npx prisma migrate dev        # cria o banco SQLite em prisma/dev.db
npm run db:seed               # dados de exemplo
npm run dev                   # http://localhost:3000
```

> No npm 11+, se a instalação avisar sobre "install scripts", libere os pacotes do banco:
> `npm install-scripts approve prisma @prisma/engines better-sqlite3 esbuild` e rode `npm rebuild`.

Para voltar o banco ao estado inicial a qualquer momento: `npm run db:seed`.

## Contas da demo (senha `demo123`)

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
- Prisma 7 + SQLite (`better-sqlite3`). Para ir para Postgres, troque o `provider` em `prisma/schema.prisma` e o adapter em `src/lib/db.ts`.
- Login próprio: senha com bcrypt e sessão em cookie JWT (`jose`). `src/proxy.ts` faz a checagem rápida por perfil; cada página e ação confere de novo no servidor.

## Onde mexer

| O quê | Arquivo |
|---|---|
| Nome, pilares | `src/lib/brand.ts` |
| Cores e fonte | `src/app/globals.css`, `src/app/layout.tsx` |
| Comodidades, práticas sustentáveis, categorias, etapas | `src/lib/constants.ts` |
| Modelo de dados | `prisma/schema.prisma` |
| Dados de exemplo | `prisma/seed.ts` |
