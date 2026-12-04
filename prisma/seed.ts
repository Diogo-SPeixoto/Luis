import "dotenv/config";
import bcrypt from "bcryptjs";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { estimateTrip, findOriginCity } from "../src/lib/geo";
import { addMonthsUTC, computeQuote, creditSchedule } from "../src/lib/club";
import { roomTotals } from "../src/lib/rooms";
import type { Room } from "../src/lib/constants";

// Dois modos:
// - SEED_DEMO=1: APAGA o banco e cria a demonstração completa (reservas, avaliações, assinantes fictícios).
//   Só para banco de testes.
// - SEED_MODE=vitrine: NÃO apaga nada. Cria hospedagens, experiências, kits, banners, planos do clube e
//   contas de teste (senha em DEMO_PASSWORD), sem reservas, avaliações ou assinantes fictícios.
//   Para remover depois: npm run vitrine:remover
const VITRINE = process.env.SEED_MODE === "vitrine" || process.argv.includes("--vitrine");
if (!VITRINE && process.env.SEED_DEMO !== "1") {
  console.error("Escolha o modo: SEED_MODE=vitrine (sem apagar nada) ou SEED_DEMO=1 (apaga tudo; só banco de testes).");
  process.exit(1);
}
const DEMO_PASSWORD = VITRINE ? (process.env.DEMO_PASSWORD ?? "") : "demo123";
if (VITRINE && DEMO_PASSWORD.length < 10) {
  console.error("Defina DEMO_PASSWORD (mínimo de 10 caracteres) para as contas de teste.");
  process.exit(1);
}

const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_URL ?? process.env.DATABASE_URL }),
});

// Fotos de exemplo (Unsplash), conferidas antes de entrar aqui. O admin troca pelas fotos da curadoria.
const u = (id: string, w = 1600) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
const IMG = {
  valley: u("1470071459604-3b5ec3a7fe05"),
  mistyHills: u("1500534314209-a25ddb2bd429"),
  waterfall: u("1432405972618-c60b0225b8f9"),
  waterfallBridge: u("1433086966358-54859d0ed716"),
  forest: u("1441974231531-c6227db76b6e"),
  forestBridge: u("1447752875215-b2761acb3c5d"),
  logCabin: u("1587061949409-02df41d5e562"),
  logCabin2: u("1449158743715-0a90ebb6d2d8"),
  cabinSunset: u("1542718610-a1d656d1884c"),
  woodPousada: u("1566073771259-6a8506099945"),
  tropicalPool: u("1520250497591-112f2f40a3f4"),
  hotel: u("1564501049412-61c2a3083791"),
  hotelNight: u("1571896349842-33c89424de2d"),
  hotelRoom: u("1618773928121-c32242e63f39"),
  hotelRoom2: u("1631049307264-da0ec9d70304"),
  farmhouse: u("1570129477492-45c003edd2be"),
  woodHouseNight: u("1568605114967-8130f3a36994"),
  glamping: u("1523987355523-c7b5b0dd90a7"),
  bedDeck: u("1596394516093-501ba68a0ba6"),
  modernHouse: u("1600585154340-be6161a56a0c"),
  modernPool: u("1600596542815-ffad4c1539a9"),
  livingRoom: u("1600607687939-ce8a6c25118c"),
  livingPlants: u("1502672260266-1c1ef2d93688"),
  kitchen: u("1484154218962-a197022b5858"),
  bedroom: u("1505693416388-ac5ce068fe85"),
  cooking: u("1556909114-f6e7ad7d3136"),
  marshmallow: u("1510672981848-a1c4f1cb5ccf"),
  campfire: u("1478131143081-80f7f84ca84d"),
  kayak: u("1530866495561-507c9faab2ed"),
  paddleKid: u("1472745942893-4b9f730c7668"),
  road: u("1500530855697-b586d89ba3ee"),
  van: u("1469854523086-cc02fe5d8800"),
  moto: u("1558981806-ec527fa84c39"),
  hiking: u("1551632811-561732d1e306"),
  guide: u("1503220317375-aaad61436b1b"),
  stars: u("1444703686981-a3abbc4d4fe3"),
  starsTent: u("1517824806704-9040b037703b"),
  family: u("1511895426328-dc8714191300"),
};

const avatar = (n: number) => `https://i.pravatar.cc/150?img=${n}`;

// Gerador pseudoaleatório determinístico: o seed gera sempre os mesmos números.
let s = 42;
const rand = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
const randInt = (min: number, max: number) => Math.floor(rand() * (max - min + 1)) + min;

const DAY = 86_400_000;
const today = new Date();
today.setUTCHours(0, 0, 0, 0);
const daysFromNow = (n: number) => new Date(today.getTime() + n * DAY);

async function main() {
  if (VITRINE) {
    if ((await db.property.count()) > 0 || (await db.user.count({ where: { email: { endsWith: "@natureexplore.com" } } })) > 0) {
      console.error("O banco já tem hospedagens ou contas de teste. Para refazer a vitrine, rode antes: npm run vitrine:remover");
      process.exit(1);
    }
  } else {
  console.log("Limpando banco…");
  await db.walletTransaction.deleteMany();
  await db.commission.deleteMany();
  await db.payout.deleteMany();
  await db.creditLot.deleteMany();
  await db.bonusLot.deleteMany();
  await db.referral.deleteMany();
  await db.referralClick.deleteMany();
  await db.partnership.deleteMany();
  await db.communityMember.deleteMany();
  await db.campaign.deleteMany();
  await db.auditLog.deleteMany();
  await db.quoteRequest.deleteMany();
  await db.clubCredit.deleteMany();
  await db.subscription.deleteMany();
  await db.clubPlan.deleteMany();
  await db.banner.deleteMany();
  await db.siteSetting.deleteMany();
  await db.bookingItem.deleteMany();
  await db.booking.deleteMany();
  await db.kitItem.deleteMany();
  await db.experienceKit.deleteMany();
  await db.experience.deleteMany();
  await db.review.deleteMany();
  await db.favorite.deleteMany();
  await db.propertyView.deleteMany();
  await db.propertyImage.deleteMany();
  await db.property.deleteMany();
  await db.city.deleteMany();
  await db.category.deleteMany();
  await db.user.deleteMany();
  }

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  console.log("Usuários…");
  const admin = await db.user.create({
    data: { name: "Equipe Nature Explore", email: "admin@natureexplore.com", passwordHash, role: "ADMIN", avatarUrl: avatar(12) },
  });
  const marina = await db.user.create({
    data: {
      name: "Marina Alves",
      email: "proprietario@natureexplore.com",
      passwordHash,
      role: "OWNER",
      phone: "(38) 99999-0001",
      avatarUrl: avatar(47),
      bio: "Nasci em São Gonçalo e voltei depois de 15 anos em BH para cuidar das casas da família.",
    },
  });
  const joao = await db.user.create({
    data: {
      name: "Seu João Pereira",
      email: "joao@natureexplore.com",
      passwordHash,
      role: "OWNER",
      avatarUrl: avatar(60),
      bio: "Tropeiro aposentado, conhece cada trilha da Serra do Espinhaço pelo nome.",
    },
  });
  const helena = await db.user.create({
    data: { name: "Helena Costa", email: "hotel@natureexplore.com", passwordHash, role: "OWNER", avatarUrl: avatar(45) },
  });
  const ana = await db.user.create({
    data: { name: "Ana Ribeiro", email: "hospede@natureexplore.com", passwordHash, role: "GUEST", avatarUrl: avatar(32), originCity: "Belo Horizonte - MG" },
  });
  const extraGuests = VITRINE ? [] : await Promise.all(
    [
      ["Carlos Menezes", 15],
      ["Juliana Souza", 44],
      ["Rafael Lima", 53],
      ["Patrícia Gomes", 26],
    ].map(([name, img], i) =>
      db.user.create({
        data: { name: String(name), email: `hospede${i + 2}@natureexplore.com`, passwordHash, role: "GUEST", avatarUrl: avatar(Number(img)) },
      }),
    ),
  );
  const guests = [ana, ...extraGuests];

  console.log("Categorias…");
  const propertyTypes = [
    ["casa", "Casa de temporada", "Casas de temporada", "home"],
    ["pousada", "Pousada", "Pousadas", "bed"],
    ["hotel", "Hotel", "Hotéis", "hotel"],
    ["chale", "Chalé", "Chalés", "cabin"],
  ];
  const TYPE: Record<string, string> = {};
  for (const [i, [slug, name, plural, icon]] of propertyTypes.entries()) {
    TYPE[slug] = (await db.category.create({ data: { kind: "HOSPEDAGEM", slug, name, plural, icon, position: i } })).id;
  }
  const experienceCategories = [
    ["caiaque", "Caiaque", "waves"],
    ["quadriciclo", "Quadriciclo", "car"],
    ["moto-de-trilha", "Moto de trilha", "bike"],
    ["guia-local", "Guia local", "compass"],
    ["trilha", "Trilha", "footprints"],
    ["ceu-e-estrelas", "Céu e estrelas", "star"],
  ];
  const EXPCAT: Record<string, string> = {};
  for (const [i, [slug, name, icon]] of experienceCategories.entries()) {
    EXPCAT[slug] = (await db.category.create({ data: { kind: "EXPERIENCIA", slug, name, icon, position: i } })).id;
  }

  console.log("Cidade…");
  const city = await db.city.create({
    data: {
      slug: "sao-goncalo-do-rio-preto",
      name: "São Gonçalo do Rio Preto",
      state: "MG",
      tagline: "Águas escuras, cachoeiras e o cerrado da Serra do Espinhaço",
      description:
        "Uma cidade pequena no Alto Jequitinhonha, vizinha de Diamantina, que guarda o Parque Estadual do Rio Preto. Rio de águas cor de chá, prainhas de areia branca, cachoeiras, campos de sempre-vivas e um céu tão limpo que a Via Láctea aparece a olho nu. Aqui o tempo anda devagar, a comida vem do fogão a lenha e todo mundo conhece todo mundo.",
      coverUrl: IMG.valley,
      latitude: -18.0022,
      longitude: -43.3858,
      roadTrips: JSON.stringify([
        { from: "Belo Horizonte", km: 360, hours: "5h30", tip: "Pare em Diamantina para almoçar e caminhar pelo centro histórico. Os últimos quilômetros têm trechos de terra: vá com calma." },
        { from: "Diamantina", km: 70, hours: "1h20", tip: "Estrada bonita entre campos rupestres. Melhor fazer de dia." },
        { from: "Montes Claros", km: 300, hours: "4h30", tip: "Abasteça antes de sair da rodovia principal." },
      ]),
    },
  });

  console.log("Hospedagens…");
  type P = {
    slug: string;
    title: string;
    type: string;
    owner: string | null;
    status: string;
    featured?: boolean;
    summary: string;
    story: string;
    hostStory?: string;
    maxGuests: number;
    bedrooms: number;
    beds: number;
    bathrooms: number;
    pricePerNight: number;
    cleaningFee: number;
    amenities: string[];
    sustainability: string[];
    petFriendly?: boolean;
    neighborhood: string;
    driveTip: string;
    lat: number;
    lng: number;
    images: [string, string][];
    curation: Record<string, boolean>;
    curationNotes?: string;
  };

  const props: P[] = [
    {
      slug: "casa-do-rio-preto",
      title: "Casa do Rio Preto",
      type: "casa",
      owner: marina.id,
      status: "PUBLICADO",
      featured: true,
      summary: "Casa de madeira a 5 minutos a pé da prainha, com fogão a lenha e varanda de frente para a mata.",
      story:
        "A casa foi construída pelo avô da Marina nos anos 80, com madeira de demolição e as mãos de quase toda a vizinhança. Durante anos ficou fechada, até que a Marina voltou de BH e decidiu abrir as portas para famílias que querem desacelerar. O café da manhã sai do fogão a lenha, o pão vem da padaria da Dona Cida e, à noite, a única luz é a da fogueira e das estrelas.",
      hostStory: "A Marina recebe pessoalmente cada família, deixa um mapa desenhado à mão com as cachoeiras e indica os guias da cidade.",
      maxGuests: 6,
      bedrooms: 3,
      beds: 4,
      bathrooms: 2,
      pricePerNight: 480,
      cleaningFee: 120,
      amenities: ["Wi-Fi", "Cozinha completa", "Fogão a lenha", "Churrasqueira", "Varanda com rede", "Estacionamento", "Acesso ao rio", "Fogueira", "Roupa de cama"],
      sustainability: ["Energia solar", "Compostagem", "Fornecedores e mão de obra locais", "Construção com materiais da região"],
      petFriendly: true,
      neighborhood: "Beira-rio, próximo à entrada do parque",
      driveTip: "Os últimos 3 km são de terra batida, tranquilos para carro de passeio fora da época de chuva.",
      lat: -18.0021,
      lng: -43.3769,
      images: [
        [IMG.logCabin, "A casa vista da trilha que leva ao rio"],
        [IMG.livingPlants, "Sala com janelas para a mata"],
        [IMG.kitchen, "Cozinha completa"],
        [IMG.bedroom, "Quarto do casal"],
        [IMG.marshmallow, "Noite de fogueira"],
      ],
      curation: { visita: true, fotos: true, video: true, redes: true, sustentavel: true },
      curationNotes: "Casa-modelo da curadoria. Vídeo publicado no Instagram em agosto.",
    },
    {
      slug: "pousada-sempre-viva",
      title: "Pousada Sempre-Viva",
      type: "pousada",
      owner: marina.id,
      status: "PUBLICADO",
      featured: true,
      summary: "Pousada familiar com piscina natural, café da manhã mineiro e passeios guiados ao parque.",
      story:
        "O nome é uma homenagem às sempre-vivas, flores que colorem os campos da região e que por muito tempo sustentaram as famílias daqui. A pousada tem oito quartos, uma piscina abastecida pela água da serra e um quintal enorme onde as crianças brincam até escurecer. Todo o café da manhã é feito com produtos de produtores vizinhos.",
      hostStory: "Quem cuida do dia a dia é a família da Marina: a mãe na cozinha, o primo como guia.",
      maxGuests: 4,
      bedrooms: 1,
      beds: 2,
      bathrooms: 1,
      pricePerNight: 350,
      cleaningFee: 0,
      amenities: ["Wi-Fi", "Café da manhã", "Piscina", "Estacionamento", "Espaço kids", "Roupa de cama", "Varanda com rede"],
      sustainability: ["Horta orgânica", "Coleta seletiva", "Fornecedores e mão de obra locais", "Produtos de limpeza biodegradáveis"],
      neighborhood: "Centro, a 2 km do parque",
      driveTip: "Acesso todo asfaltado, estacionamento coberto dentro da pousada.",
      lat: -18.0048,
      lng: -43.3842,
      images: [
        [IMG.woodPousada, "Área da piscina"],
        [IMG.tropicalPool, "Piscina natural e jardim"],
        [IMG.hotelRoom2, "Quarto família"],
        [IMG.cooking, "Café da manhã feito na hora"],
      ],
      curation: { visita: true, fotos: true, video: true, redes: true, sustentavel: true },
    },
    {
      slug: "chale-serra-do-espinhaco",
      title: "Chalé Serra do Espinhaço",
      type: "chale",
      owner: joao.id,
      status: "PUBLICADO",
      featured: true,
      summary: "Chalé isolado no alto do morro, com pôr do sol sobre a serra e lareira para as noites frias.",
      story:
        "Seu João levou dois anos para erguer este chalé, pedra por pedra, no terreno onde criava gado. Do deck dá para ver a serra inteira mudar de cor no fim da tarde. Não tem vizinho por perto: é você, sua família e o barulho do vento no capim.",
      hostStory: "Seu João mora na casa de baixo e adora contar causos. Se pedir, ele leva a família numa caminhada até a nascente.",
      maxGuests: 4,
      bedrooms: 2,
      beds: 2,
      bathrooms: 1,
      pricePerNight: 390,
      cleaningFee: 80,
      amenities: ["Lareira", "Cozinha completa", "Varanda com rede", "Estacionamento", "Fogueira", "Roupa de cama"],
      sustainability: ["Energia solar", "Captação de água da chuva", "Tratamento de esgoto ecológico", "Construção com materiais da região"],
      petFriendly: true,
      neighborhood: "Zona rural, 8 km do centro",
      driveTip: "Estrada de terra com subida no final. Em dias de chuva, recomendamos carro mais alto.",
      lat: -17.9712,
      lng: -43.4101,
      images: [
        [IMG.cabinSunset, "O chalé no fim de tarde"],
        [IMG.bedDeck, "Deck com vista para a serra"],
        [IMG.livingRoom, "Sala com lareira"],
        [IMG.mistyHills, "A vista de manhã cedo"],
      ],
      curation: { visita: true, fotos: true, video: true, redes: false, sustentavel: true },
    },
    {
      slug: "hotel-mirante-do-vale",
      title: "Hotel Mirante do Vale",
      type: "hotel",
      owner: helena.id,
      status: "PUBLICADO",
      summary: "Hotel com piscina aquecida, restaurante regional e quartos amplos para famílias.",
      story:
        "O Mirante nasceu para receber quem vem conhecer o parque e quer conforto depois de um dia de trilha. A Helena faz questão de que tudo, do sabonete ao doce de leite, venha da região. O restaurante serve comida mineira e abre para a cidade aos domingos.",
      maxGuests: 5,
      bedrooms: 1,
      beds: 3,
      bathrooms: 1,
      pricePerNight: 560,
      cleaningFee: 0,
      amenities: ["Wi-Fi", "Café da manhã", "Piscina", "Ar-condicionado", "Estacionamento", "Espaço kids", "Roupa de cama"],
      sustainability: ["Energia solar", "Coleta seletiva", "Fornecedores e mão de obra locais"],
      neighborhood: "Saída para Diamantina",
      driveTip: "Na beira da estrada principal, chegada fácil mesmo à noite.",
      lat: -18.0101,
      lng: -43.3701,
      images: [
        [IMG.hotel, "Fachada e piscina"],
        [IMG.hotelNight, "Piscina aquecida à noite"],
        [IMG.hotelRoom, "Suíte família"],
      ],
      curation: { visita: true, fotos: true, video: false, redes: true, sustentavel: true },
    },
    {
      slug: "casa-da-vo-lourdes",
      title: "Casa da Vó Lourdes",
      type: "casa",
      owner: joao.id,
      status: "PUBLICADO",
      summary: "Casarão de fazenda com quintal de frutas, galinhas e espaço para a família inteira.",
      story:
        "Foi aqui que a Vó Lourdes criou nove filhos. A casa continua do jeito que era: varanda comprida, mesa de 14 lugares e um pomar de jabuticaba, manga e goiaba. É o lugar perfeito para reunir avós, tios e primos num feriado prolongado.",
      maxGuests: 12,
      bedrooms: 5,
      beds: 8,
      bathrooms: 3,
      pricePerNight: 780,
      cleaningFee: 200,
      amenities: ["Cozinha completa", "Fogão a lenha", "Churrasqueira", "Varanda com rede", "Estacionamento", "Espaço kids", "Roupa de cama"],
      sustainability: ["Horta orgânica", "Compostagem", "Captação de água da chuva"],
      petFriendly: true,
      neighborhood: "Comunidade rural do Ribeirão",
      driveTip: "Cabem 4 carros na garagem. Estrada de terra bem conservada.",
      lat: -17.9898,
      lng: -43.3533,
      images: [
        [IMG.farmhouse, "A casa e o gramado"],
        [IMG.woodHouseNight, "Fim de tarde na varanda"],
        [IMG.kitchen, "Cozinha de fazenda"],
      ],
      curation: { visita: true, fotos: true, video: false, redes: false, sustentavel: true },
    },
    {
      slug: "casa-beijinho",
      title: "Casa Beijinho",
      type: "casa",
      owner: marina.id,
      status: "PUBLICADO",
      summary: "Casa colorida no centro histórico, com quintal de mangueiras e três quartos para a família toda.",
      story:
        "O apelido veio da dona Zezé, que distribuía beijinhos de coco para a criançada da rua toda tarde. A casa ganhou cores novas, mas o quintal continua o mesmo: mangueiras, rede e mesa comprida para o almoço de domingo. Fica a duas quadras da praça e a 10 minutos de carro do parque.",
      hostStory: "A Marina deixa a geladeira com doce de leite da cidade e uma lista dos melhores lugares para comer.",
      maxGuests: 8,
      bedrooms: 3,
      beds: 5,
      bathrooms: 2,
      pricePerNight: 420,
      cleaningFee: 100,
      amenities: ["Wi-Fi", "Cozinha completa", "Churrasqueira", "Varanda com rede", "Estacionamento", "Roupa de cama", "Espaço kids"],
      sustainability: ["Coleta seletiva", "Fornecedores e mão de obra locais", "Produtos de limpeza biodegradáveis"],
      neighborhood: "Centro histórico",
      driveTip: "Rua calçada de pedra, com vaga para 2 carros na frente da casa.",
      lat: -18.0009,
      lng: -43.3834,
      images: [
        [IMG.woodHouseNight, "A casa no fim de tarde"],
        [IMG.livingRoom, "Sala de estar"],
        [IMG.bedroom, "Suíte do casal"],
        [IMG.kitchen, "Cozinha"],
      ],
      curation: { visita: true, fotos: true, video: false, redes: true, sustentavel: true },
    },
    {
      slug: "refugio-estrelado",
      title: "Refúgio Estrelado",
      type: "casa",
      owner: marina.id,
      status: "EM_CURADORIA",
      summary: "Glamping com trailer restaurado no meio do campo, feito para observar as estrelas.",
      story: "Um trailer dos anos 70 restaurado, com cama de casal, deck e telescópio. Ainda em produção de conteúdo.",
      maxGuests: 2,
      bedrooms: 1,
      beds: 1,
      bathrooms: 1,
      pricePerNight: 320,
      cleaningFee: 60,
      amenities: ["Fogueira", "Roupa de cama", "Estacionamento"],
      sustainability: ["Energia solar", "Tratamento de esgoto ecológico"],
      neighborhood: "Campo das Sempre-Vivas",
      driveTip: "Último trecho a pé (200 m).",
      lat: -17.9801,
      lng: -43.3999,
      images: [
        [IMG.glamping, "O trailer"],
        [IMG.starsTent, "Céu de inverno"],
      ],
      curation: { visita: true, fotos: true, video: false, redes: false, sustentavel: false },
      curationNotes: "Falta gravar o vídeo noturno (agendado para lua nova) e conferir a fossa ecológica.",
    },
    {
      slug: "casa-moderna-da-cachoeira",
      title: "Casa Moderna da Cachoeira",
      type: "casa",
      owner: null,
      status: "RASCUNHO",
      summary: "Casa contemporânea com piscina, a 10 minutos da Cachoeira do Crioulo.",
      story: "Cadastro inicial enviado pelo proprietário. Visita ainda não agendada.",
      maxGuests: 8,
      bedrooms: 4,
      beds: 5,
      bathrooms: 4,
      pricePerNight: 950,
      cleaningFee: 250,
      amenities: ["Wi-Fi", "Piscina", "Ar-condicionado", "Cozinha completa", "Churrasqueira"],
      sustainability: [],
      neighborhood: "Estrada do parque",
      driveTip: "",
      lat: -17.9955,
      lng: -43.3901,
      images: [
        [IMG.modernHouse, "Fachada"],
        [IMG.modernPool, "Piscina"],
      ],
      curation: {},
      curationNotes: "Agendar visita. Verificar se a casa combina com a proposta (muito urbana?).",
    },
  ];

  const R = (name: string, suite: boolean, beds: Room["beds"]): Room => ({ name, suite, beds });
  const ROOMS: Record<string, Room[]> = {
    "casa-do-rio-preto": [R("Quarto do casal", true, { casal: 1 }), R("Quarto das crianças", false, { solteiro: 2 }), R("Quarto de hóspedes", false, { casal: 1 })],
    "pousada-sempre-viva": [R("Quarto família", true, { casal: 1, solteiro: 2 })],
    "chale-serra-do-espinhaco": [R("Mezanino", false, { casal: 1 }), R("Quarto da lareira", false, { solteiro: 2 })],
    "hotel-mirante-do-vale": [R("Suíte família", true, { casal: 1, solteiro: 1, sofaCama: 1 })],
    "casa-da-vo-lourdes": [
      R("Quarto da Vó", true, { casal: 1 }),
      R("Quarto dos tios", false, { casal: 1 }),
      R("Quarto dos primos", false, { beliche: 2 }),
      R("Quarto azul", false, { casal: 1, solteiro: 1 }),
      R("Quarto da varanda", false, { solteiro: 2 }),
    ],
    "casa-beijinho": [R("Quarto 1", true, { casal: 1 }), R("Quarto 2", false, { casal: 1, solteiro: 1 }), R("Quarto 3", false, { casal: 1, solteiro: 1 })],
    "refugio-estrelado": [R("Trailer", false, { casal: 1 })],
    "casa-moderna-da-cachoeira": [
      R("Suíte master", true, { casal: 1 }),
      R("Suíte 2", true, { casal: 1 }),
      R("Suíte 3", true, { casal: 1 }),
      R("Suíte das crianças", true, { solteiro: 2 }),
    ],
  };

  const properties = [];
  for (const p of props) {
    const rooms = ROOMS[p.slug] ?? [];
    const totals = roomTotals(rooms);
    const created = await db.property.create({
      data: {
        slug: p.slug,
        title: p.title,
        typeId: TYPE[p.type],
        summary: p.summary,
        story: p.story,
        hostStory: p.hostStory,
        maxGuests: p.maxGuests,
        bedrooms: rooms.length ? totals.bedrooms : p.bedrooms,
        beds: rooms.length ? totals.beds : p.beds,
        suites: totals.suites,
        rooms: JSON.stringify(rooms),
        bathrooms: p.bathrooms,
        pricePerNight: p.pricePerNight,
        cleaningFee: p.cleaningFee,
        amenities: JSON.stringify(p.amenities),
        sustainability: JSON.stringify(p.sustainability),
        petFriendly: p.petFriendly ?? false,
        neighborhood: p.neighborhood,
        driveTip: p.driveTip,
        latitude: p.lat,
        longitude: p.lng,
        instagramUrl: p.status === "PUBLICADO" ? "https://instagram.com/" : null,
        status: p.status,
        featured: p.featured ?? false,
        curation: JSON.stringify(p.curation),
        curationNotes: p.curationNotes,
        cityId: city.id,
        ownerId: p.owner,
        images: { create: p.images.map(([url, caption], position) => ({ url, caption, position })) },
      },
    });
    properties.push({ ...created, def: p });
  }

  console.log("Experiências…");
  const expDefs = [
    {
      slug: "caiaque-no-rio-preto",
      title: "Caiaque no Rio Preto",
      category: "caiaque",
      summary: "Remada tranquila pelas águas cor de chá, com parada numa prainha de areia branca.",
      description:
        "Saímos da ponte velha e descemos o rio com calma, observando as aves e as formações de pedra. No meio do caminho, parada para banho e lanche numa prainha. Caiaques duplos, ideais para pais e filhos.",
      durationHours: 3,
      pricePerPerson: 140,
      difficulty: "LEVE",
      minAge: 7,
      includes: ["Caiaque duplo", "Colete e remo", "Instrutor", "Lanche na prainha"],
      meetingPoint: "Ponte velha do Rio Preto",
      partnerName: "Rio Preto Aventura",
      imageUrl: IMG.kayak,
    },
    {
      slug: "quadriciclo-estradas-de-terra",
      title: "Quadriciclo pelas estradas de terra",
      category: "quadriciclo",
      summary: "Passeio pelas estradas rurais até o mirante, passando por comunidades e campos rupestres.",
      description:
        "Um roteiro de 35 km por estradas de terra, com paradas num mirante, numa casa de farinha e num poço para banho. Os quadriciclos levam duas pessoas e os guias explicam tudo antes de sair.",
      durationHours: 4,
      pricePerPerson: 260,
      difficulty: "MODERADA",
      minAge: 12,
      includes: ["Quadriciclo para 2 pessoas", "Capacete", "Guia", "Água e frutas"],
      meetingPoint: "Praça da Matriz",
      partnerName: "Trilhas do Espinhaço",
      imageUrl: IMG.road,
    },
    {
      slug: "moto-de-trilha-na-serra",
      title: "Moto de trilha na Serra",
      category: "moto-de-trilha",
      summary: "Trilha off-road pela Serra do Espinhaço com piloto experiente acompanhando.",
      description:
        "Para quem já pilota: subidas de pedra, trechos de areia e travessias de riacho. Motos revisadas, equipamento completo e um guia que conhece cada curva.",
      durationHours: 5,
      pricePerPerson: 390,
      difficulty: "DESAFIADORA",
      minAge: 18,
      includes: ["Moto 250cc", "Equipamento de proteção", "Guia piloto", "Almoço na roça"],
      meetingPoint: "Oficina do Zé Moto",
      partnerName: "Trilhas do Espinhaço",
      imageUrl: IMG.moto,
    },
    {
      slug: "guia-parque-estadual",
      title: "Dia com guia no Parque Estadual",
      category: "guia-local",
      summary: "Um dia inteiro no Parque Estadual do Rio Preto com guia credenciado da comunidade.",
      description:
        "O guia conta a história do garimpo, mostra plantas do cerrado e leva a família pelos melhores pontos de banho. Ritmo ajustado para crianças e avós.",
      durationHours: 7,
      pricePerPerson: 120,
      difficulty: "LEVE",
      minAge: 0,
      includes: ["Guia credenciado", "Ingresso do parque", "Seguro"],
      meetingPoint: "Portaria do parque",
      partnerName: "Associação de Guias do Rio Preto",
      imageUrl: IMG.guide,
    },
    {
      slug: "trilha-das-cachoeiras",
      title: "Trilha das cachoeiras",
      category: "trilha",
      summary: "Caminhada de 8 km com três quedas d'água e poços para banho.",
      description:
        "A trilha mais procurada da região: começa na mata ciliar, sobe para os campos e termina numa cachoeira de 20 metros. Leve roupa de banho.",
      durationHours: 5,
      pricePerPerson: 90,
      difficulty: "MODERADA",
      minAge: 8,
      includes: ["Guia", "Lanche de trilha", "Seguro"],
      meetingPoint: "Portaria do parque",
      partnerName: "Associação de Guias do Rio Preto",
      imageUrl: IMG.waterfall,
    },
    {
      slug: "noite-de-estrelas",
      title: "Noite de estrelas",
      category: "ceu-e-estrelas",
      summary: "Observação do céu com telescópio, histórias das constelações e chocolate quente.",
      description:
        "Longe das luzes da cidade, o céu de São Gonçalo é um dos mais escuros de Minas. Um astrônomo amador apresenta planetas, nebulosas e as constelações que os antigos usavam para se orientar.",
      durationHours: 2,
      pricePerPerson: 80,
      difficulty: "LEVE",
      minAge: 0,
      includes: ["Telescópio", "Mantas", "Chocolate quente"],
      meetingPoint: "Campo das Sempre-Vivas",
      partnerName: "Céu do Espinhaço",
      imageUrl: IMG.stars,
    },
  ];
  const experiences: Record<string, { id: string; pricePerPerson: number }> = {};
  // Vídeo de exemplo (Pexels, licença livre). O admin troca pelo vídeo da curadoria.
  const KAYAK_VIDEO = "https://videos.pexels.com/video-files/8206981/8206981-sd_960_540_24fps.mp4";
  const GALLERY: Record<string, string[]> = {
    "caiaque-no-rio-preto": [IMG.paddleKid, IMG.waterfall],
    "trilha-das-cachoeiras": [IMG.waterfallBridge, IMG.hiking],
    "guia-parque-estadual": [IMG.forest, IMG.forestBridge],
  };
  for (const { category, ...e } of expDefs) {
    const created = await db.experience.create({
      data: {
        ...e,
        includes: JSON.stringify(e.includes),
        cityId: city.id,
        categoryId: EXPCAT[category],
        gallery: JSON.stringify(GALLERY[e.slug] ?? []),
        videoUrl: e.slug === "caiaque-no-rio-preto" ? KAYAK_VIDEO : null,
      },
    });
    experiences[e.slug] = created;
  }

  console.log("Kits…");
  const kitDefs = [
    {
      slug: "fim-de-semana-em-familia",
      title: "Fim de semana em família",
      summary: "Cachoeira, caiaque e estrelas: o roteiro completo para pais e filhos.",
      description:
        "Dois dias pensados para famílias com crianças a partir de 7 anos. Sábado de manhã, trilha das cachoeiras; à tarde, descanso. À noite, observação das estrelas. Domingo, caiaque no Rio Preto antes de pegar a estrada de volta.",
      days: 2,
      price: 980,
      maxPeople: 4,
      imageUrl: IMG.family,
      propertySlug: null as string | null,
      items: [
        ["trilha-das-cachoeiras", 1],
        ["noite-de-estrelas", 1],
        ["caiaque-no-rio-preto", 2],
      ] as [string, number][],
    },
    {
      slug: "aventura-sobre-rodas",
      title: "Aventura sobre rodas",
      summary: "Quadriciclo e moto de trilha para quem gosta de poeira e adrenalina.",
      description: "Um dia de quadriciclo pelas estradas rurais e um dia de moto de trilha na serra. Para adultos e adolescentes (quadriciclo).",
      days: 2,
      price: 1150,
      maxPeople: 2,
      imageUrl: IMG.van,
      propertySlug: null,
      items: [
        ["quadriciclo-estradas-de-terra", 1],
        ["moto-de-trilha-na-serra", 2],
      ] as [string, number][],
    },
    {
      slug: "imersao-no-parque",
      title: "Imersão no Parque",
      summary: "Três dias na Pousada Sempre-Viva com guia, trilhas e noite de estrelas.",
      description:
        "O kit mais completo: guia no parque, trilha das cachoeiras e noite de estrelas, com as atividades encaixadas nos dias de hospedagem na Pousada Sempre-Viva.",
      days: 3,
      price: 1290,
      maxPeople: 4,
      imageUrl: IMG.forestBridge,
      propertySlug: "pousada-sempre-viva",
      items: [
        ["guia-parque-estadual", 1],
        ["trilha-das-cachoeiras", 2],
        ["noite-de-estrelas", 2],
      ] as [string, number][],
    },
  ];
  const kits: Record<string, { id: string; price: number }> = {};
  for (const k of kitDefs) {
    const property = k.propertySlug ? properties.find((p) => p.slug === k.propertySlug) : null;
    const created = await db.experienceKit.create({
      data: {
        slug: k.slug,
        title: k.title,
        summary: k.summary,
        description: k.description,
        days: k.days,
        price: k.price,
        maxPeople: k.maxPeople,
        imageUrl: k.imageUrl,
        gallery: JSON.stringify(k.slug === "fim-de-semana-em-familia" ? [IMG.campfire, IMG.stars] : []),
        cityId: city.id,
        propertyId: property?.id,
        items: { create: k.items.map(([slug, day]) => ({ experienceId: experiences[slug].id, day })) },
      },
    });
    kits[k.slug] = created;
  }

  // De onde vêm as famílias (pesos aproximados)
  const ORIGINS: [string, number][] = [
    ["Belo Horizonte - MG", 30], ["Diamantina - MG", 8], ["Montes Claros - MG", 8], ["São Paulo - SP", 8],
    ["Sete Lagoas - MG", 5], ["Contagem - MG", 5], ["Rio de Janeiro - RJ", 5], ["Brasília - DF", 5],
    ["Curvelo - MG", 4], ["Ipatinga - MG", 4], ["Vitória - ES", 3], ["Uberlândia - MG", 3],
    ["Governador Valadares - MG", 3], ["Juiz de Fora - MG", 3], ["Campinas - SP", 2], ["Goiânia - GO", 2], ["Salvador - BA", 2],
  ];
  const totalWeight = ORIGINS.reduce((sum, [, w]) => sum + w, 0);
  const pickOrigin = () => {
    let r = rand() * totalWeight;
    const label = ORIGINS.find(([, w]) => (r -= w) < 0)?.[0] ?? ORIGINS[0][0];
    const c = findOriginCity(label)!;
    return { originCity: c.name, originState: c.uf, distanceKm: estimateTrip(c, { lat: -18.0022, lng: -43.3858 }).km };
  };

  if (!VITRINE) {
  console.log("Visualizações, reservas e avaliações…");
  const published = properties.filter((p) => p.status === "PUBLICADO");
  const reviewTexts = [
    "Lugar mágico. As crianças não queriam ir embora e a gente também não.",
    "Tudo muito cuidado, e a recepção foi como chegar na casa de parente.",
    "Melhor viagem de carro que fizemos em família. A estrada já vale o passeio.",
    "Silêncio, céu estrelado e comida boa. Voltaremos no inverno.",
    "As dicas de trilha fizeram toda a diferença. Muito obrigado!",
  ];

  for (const p of published) {
    const popularity = p.featured ? 1.6 : 1;
    const views = [];
    for (let d = 89; d >= 0; d--) {
      const weekend = [0, 5, 6].includes(daysFromNow(-d).getUTCDay()) ? 1.5 : 1;
      const n = Math.round(randInt(3, 12) * popularity * weekend);
      for (let i = 0; i < n; i++) {
        views.push({ propertyId: p.id, createdAt: new Date(daysFromNow(-d).getTime() + randInt(0, DAY - 1)) });
      }
    }
    await db.propertyView.createMany({ data: views });

    // Reservas passadas e futuras
    const count = p.featured ? 7 : 4;
    for (let i = 0; i < count; i++) {
      const start = randInt(-80, 50);
      const nights = randInt(2, 4);
      const guestsCount = Math.min(p.def.maxGuests, randInt(2, 5));
      const status = start < 0 ? (rand() < 0.85 ? "CONFIRMADA" : "CANCELADA") : rand() < 0.6 ? "CONFIRMADA" : "PENDENTE";
      const withExperience = rand() < 0.5;
      const exp = experiences["caiaque-no-rio-preto"];
      const lodging = p.def.pricePerNight * nights + p.def.cleaningFee;
      const extras = withExperience ? exp.pricePerPerson * guestsCount : 0;
      await db.booking.create({
        data: {
          checkIn: daysFromNow(start),
          checkOut: daysFromNow(start + nights),
          guests: guestsCount,
          totalPrice: lodging + extras,
          status,
          createdAt: daysFromNow(Math.min(start - randInt(5, 30), 0)),
          guestId: guests[randInt(1, guests.length - 1)].id,
          propertyId: p.id,
          message: rand() < 0.5 ? "Vamos com as crianças, chegamos de carro no fim da tarde." : null,
          ...pickOrigin(),
          items: withExperience ? { create: [{ experienceId: exp.id, participants: guestsCount, price: extras }] } : undefined,
        },
      });
    }

    // Avaliações
    for (let i = 0; i < randInt(2, 4); i++) {
      await db.review.create({
        data: {
          rating: rand() < 0.75 ? 5 : 4,
          comment: reviewTexts[randInt(0, reviewTexts.length - 1)],
          userId: guests[randInt(1, guests.length - 1)].id,
          propertyId: p.id,
          createdAt: daysFromNow(-randInt(10, 200)),
        },
      });
    }
  }

  // Viagens da Ana (hóspede da demo): uma futura com kit, uma passada
  const casa = properties.find((p) => p.slug === "casa-do-rio-preto")!;
  const chale = properties.find((p) => p.slug === "chale-serra-do-espinhaco")!;
  await db.booking.create({
    data: {
      checkIn: daysFromNow(21),
      checkOut: daysFromNow(24),
      guests: 4,
      totalPrice: casa.def.pricePerNight * 3 + casa.def.cleaningFee + kits["fim-de-semana-em-familia"].price,
      status: "PENDENTE",
      message: "Somos eu, meu marido e dois filhos (8 e 11 anos). Vamos de BH de carro!",
      originCity: "Belo Horizonte",
      originState: "MG",
      distanceKm: 330,
      guestId: ana.id,
      propertyId: casa.id,
      items: { create: [{ kitId: kits["fim-de-semana-em-familia"].id, participants: 4, price: kits["fim-de-semana-em-familia"].price }] },
    },
  });
  await db.booking.create({
    data: {
      checkIn: daysFromNow(-60),
      checkOut: daysFromNow(-57),
      guests: 3,
      totalPrice: chale.def.pricePerNight * 3 + chale.def.cleaningFee,
      status: "CONFIRMADA",
      guestId: ana.id,
      propertyId: chale.id,
      originCity: "Belo Horizonte",
      originState: "MG",
      distanceKm: 330,
      createdAt: daysFromNow(-90),
    },
  });
  await db.favorite.createMany({
    data: [
      { userId: ana.id, propertyId: casa.id },
      { userId: ana.id, propertyId: properties.find((p) => p.slug === "pousada-sempre-viva")!.id },
    ],
  });
  }

  await seedHome();
  await seedClub({ ana, published: properties.filter((p) => p.status === "PUBLICADO"), passwordHash, pickOrigin });

  console.log(
    `Pronto! Admin: ${admin.email} · Proprietária: ${marina.email} · Hóspede: ${ana.email} · senha: ${VITRINE ? "a de DEMO_PASSWORD" : "demo123"}`,
  );
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());

// ---------- Página inicial ----------
async function seedHome() {
  console.log("Banners da página inicial…");
  await db.banner.createMany({
    data: [
      {
        placement: "HERO",
        position: 0,
        eyebrow: "Começando por São Gonçalo do Rio Preto, MG",
        title: "Viagens que aproximam a família",
        subtitle: "Casas, pousadas e experiências escolhidas a dedo para quem pega a estrada em busca de natureza, tempo junto e boas histórias.",
        imageUrl: u("1470071459604-3b5ec3a7fe05", 2400),
      },
      {
        placement: "HERO",
        position: 1,
        eyebrow: "Novo · Clube Nature",
        title: "Uma casa diferente a cada mês",
        subtitle: "12 escapadas por ano no Rio Preto, com limpeza inclusa e um passaporte para colecionar lugares.",
        imageUrl: u("1542718610-a1d656d1884c", 2400),
        ctaLabel: "Conhecer o clube",
        ctaHref: "/clube",
      },
      {
        placement: "HERO",
        position: 2,
        eyebrow: "Experiências",
        title: "Remar, pedalar, olhar o céu",
        subtitle: "Caiaque, trilhas, quadriciclo e noites de estrelas com guias da região.",
        imageUrl: u("1530866495561-507c9faab2ed", 2400),
        ctaLabel: "Ver experiências",
        ctaHref: "/experiencias",
      },
      {
        placement: "FAIXA",
        position: 0,
        eyebrow: "Clube Nature",
        title: "12 escapadas por ano, a partir de R$ 590/mês",
        subtitle: "Duas noites por mês numa casa com curadoria, limpeza inclusa e uma casa nova a cada viagem. Ou só os descontos, por R$ 39/mês.",
        imageUrl: IMG.family,
        ctaLabel: "Quero ser membro",
        ctaHref: "/clube",
      },
    ],
  });
}

// ---------- Clube de assinatura ----------
type Pub = { id: string; slug: string; def: { pricePerNight: number; cleaningFee: number; maxGuests: number } };

async function seedClub({
  ana,
  published,
  passwordHash,
  pickOrigin,
}: {
  ana: { id: string };
  published: Pub[];
  passwordHash: string;
  pickOrigin: () => { originCity: string; originState: string; distanceKm: number };
}) {
  console.log("Clube de assinatura…");
  const raiz = await db.clubPlan.create({
    data: {
      slug: "raiz",
      name: "Clube Raiz",
      tagline: "Vantagens em todas as viagens, no seu ritmo",
      monthlyPrice: 39,
      creditsPerYear: 0,
      nightsPerCredit: 0,
      maxGuests: 12,
      weekendsIncluded: true,
      lodgingDiscount: 10,
      experienceDiscount: 15,
      ownerPayoutRate: 0,
      position: 0,
      perks: JSON.stringify([
        "10% de desconto em todas as hospedagens",
        "15% de desconto em experiências e kits",
        "Acesso antecipado a feriados e casas novas",
        "Convites para mutirões e encontros na cidade",
      ]),
    },
  });
  const escapadas = await db.clubPlan.create({
    data: {
      slug: "escapadas",
      name: "Escapadas",
      tagline: "Uma escapada de 2 noites por mês, de domingo a quinta",
      monthlyPrice: 590,
      creditsPerYear: 12,
      nightsPerCredit: 2,
      creditValidityMonths: 1,
      maxGuests: 4,
      maxNightlyPrice: 500,
      weekendsIncluded: false,
      lodgingDiscount: 10,
      experienceDiscount: 15,
      ownerPayoutRate: 55,
      position: 1,
      perks: JSON.stringify([
        "1 escapada por mês: 2 noites com limpeza inclusa",
        "Uma casa diferente a cada viagem (passaporte Rio Preto)",
        "Chegadas de domingo a quarta, em casas com diária até R$ 500",
        "Até 4 pessoas",
        "Todos os benefícios do Clube Raiz",
      ]),
    },
  });
  const familia = await db.clubPlan.create({
    data: {
      slug: "familia",
      name: "Família Nature",
      tagline: "Fins de semana, casas maiores e crédito que espera por você",
      monthlyPrice: 890,
      creditsPerYear: 12,
      nightsPerCredit: 2,
      creditValidityMonths: 2,
      maxGuests: 8,
      maxNightlyPrice: 0,
      weekendsIncluded: true,
      lodgingDiscount: 15,
      experienceDiscount: 20,
      ownerPayoutRate: 65,
      highlighted: true,
      position: 2,
      perks: JSON.stringify([
        "1 escapada por mês, inclusive fins de semana",
        "Todas as casas do clube, até 8 pessoas",
        "Não deu para ir? O crédito vale até o fim do mês seguinte",
        "15% nas noites extras e 20% em experiências e kits",
        "Kit de boas-vindas com produtos da região",
      ]),
    },
  });
  const plans = [raiz, escapadas, familia];
  if (VITRINE) return; // na vitrine, só os planos: nenhum assinante fictício

  const names = [
    "Fernanda Rocha", "Bruno Carvalho", "Luciana Martins", "Thiago Araújo", "Camila Barbosa", "Rodrigo Teixeira",
    "Mariana Duarte", "Gustavo Ramos", "Beatriz Moreira", "Felipe Cardoso", "Larissa Pinto", "André Fonseca",
    "Renata Lopes", "Eduardo Nunes", "Aline Castro", "Marcelo Vieira", "Paula Freitas", "Diego Correia",
  ];
  const members: { userId: string; plan: (typeof plans)[number]; startMonthsAgo: number }[] = [];
  for (const [i, name] of names.entries()) {
    const plan = plans[i % 3];
    const user = await db.user.create({
      data: { name, email: `membro${i + 1}@natureexplore.com`, passwordHash, role: "GUEST", avatarUrl: avatar(((i * 7) % 70) + 1) },
    });
    members.push({ userId: user.id, plan, startMonthsAgo: randInt(1, 11) });
  }
  // A Ana (hóspede da demo) é do Família Nature há 4 meses
  members.push({ userId: ana.id, plan: familia, startMonthsAgo: 4 });

  for (const m of members) {
    const start = addMonthsUTC(today, -m.startMonthsAgo);
    const sub = await db.subscription.create({
      data: {
        userId: m.userId,
        planId: m.plan.id,
        startedAt: start,
        endsAt: addMonthsUTC(start, 12),
        monthlyPrice: m.plan.monthlyPrice,
        createdAt: start,
      },
    });
    const schedule = creditSchedule(start, m.plan.creditsPerYear, m.plan.creditValidityMonths);
    const isAna = m.userId === ana.id;
    const eligible = published.filter((p) => m.plan.maxNightlyPrice === 0 || p.def.pricePerNight <= m.plan.maxNightlyPrice);
    const visited: string[] = [];
    for (const c of schedule) {
      const credit = await db.clubCredit.create({ data: { ...c, subscriptionId: sub.id } });
      const past = c.expiresAt <= today;
      // Ana: usou os meses 1 e 3, deixou passar o 2; o 4 está disponível agora
      const use = isAna ? c.month === 1 || c.month === 3 : past ? rand() < 0.72 : c.availableFrom <= today && rand() < 0.3;
      if (!use || eligible.length === 0) continue;

      const pool = eligible.filter((p) => !visited.includes(p.id));
      const from = pool.length ? pool : eligible;
      const house = isAna
        ? published.find((p) => p.slug === (c.month === 1 ? "pousada-sempre-viva" : "casa-da-vo-lourdes"))!
        : from[randInt(0, from.length - 1)];

      // Chegada dentro da janela do crédito; no plano Escapadas, de domingo a quarta
      const span = Math.max(1, Math.round((c.expiresAt.getTime() - c.availableFrom.getTime()) / DAY) - 3);
      let checkIn = new Date(c.availableFrom.getTime() + randInt(0, span) * DAY);
      if (isAna) checkIn = new Date(c.availableFrom.getTime() + 9 * DAY);
      if (!past && checkIn < today) checkIn = new Date(today.getTime() + randInt(3, 12) * DAY);
      if (!m.plan.weekendsIncluded) while (![0, 1, 2, 3].includes(checkIn.getUTCDay())) checkIn = new Date(checkIn.getTime() + DAY);
      if (checkIn >= c.expiresAt) continue;
      visited.push(house.id);

      const nights = m.plan.nightsPerCredit;
      const quote = computeQuote({
        pricePerNight: house.def.pricePerNight,
        cleaningFee: house.def.cleaningFee,
        nights,
        guests: 4,
        experiences: [],
        kits: [],
        member: m.plan,
        clubNights: nights,
      });
      const booking = await db.booking.create({
        data: {
          checkIn,
          checkOut: new Date(checkIn.getTime() + nights * DAY),
          guests: Math.min(house.def.maxGuests, m.plan.maxGuests, isAna ? 4 : randInt(2, 4)),
          totalPrice: quote.total,
          clubNights: nights,
          clubPayout: quote.ownerPayout,
          status: checkIn < today ? "CONFIRMADA" : rand() < 0.5 ? "CONFIRMADA" : "PENDENTE",
          createdAt: new Date(Math.min(checkIn.getTime() - randInt(5, 20) * DAY, today.getTime())),
          guestId: m.userId,
          propertyId: house.id,
          message: isAna ? "Escapada do clube! Vamos os quatro." : null,
          ...(isAna ? { originCity: "Belo Horizonte", originState: "MG", distanceKm: 330 } : pickOrigin()),
        },
      });
      await db.clubCredit.update({ where: { id: credit.id }, data: { bookingId: booking.id } });
    }
  }
}
