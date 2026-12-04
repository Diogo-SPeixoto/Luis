import "server-only";
import { connection } from "next/server";
import { db } from "./db";

// Textos editáveis da página inicial. A administração altera em /admin/pagina-inicial;
// o que não foi alterado usa o padrão abaixo.
export const HOME_TEXT_FIELDS = [
  { group: "Hospedagens", key: "properties.title", label: "Título", default: "Hospedagens com curadoria" },
  {
    group: "Hospedagens",
    key: "properties.subtitle",
    label: "Subtítulo",
    default: "Cada lugar foi visitado, fotografado e vivido pela nossa equipe antes de entrar aqui.",
    long: true,
  },
  { group: "Pilares", key: "pillars.eyebrow", label: "Chamada", default: "Nossos pilares" },
  { group: "Pilares", key: "pillars.title", label: "Título", default: "A estrada também faz parte da viagem" },
  {
    group: "Pilares",
    key: "pillars.text",
    label: "Texto",
    default: "Acreditamos que viajar de carro em família fortalece o que importa: as conversas, as paradas no caminho e as memórias que ficam.",
    long: true,
  },
  { group: "Experiências", key: "experiences.title", label: "Título", default: "Experiências na natureza" },
  {
    group: "Experiências",
    key: "experiences.subtitle",
    label: "Subtítulo",
    default: "Caiaque, quadriciclo, moto de trilha, guias locais e noites de estrelas.",
    long: true,
  },
  { group: "Kits", key: "kits.title", label: "Título", default: "Kits de experiências completas" },
  { group: "Kits", key: "kits.subtitle", label: "Subtítulo", default: "Roteiros prontos, com tudo combinado. Vocês só precisam chegar.", long: true },
  { group: "Pé na estrada", key: "road.eyebrow", label: "Chamada", default: "Pé na estrada em família" },
  { group: "Pé na estrada", key: "road.title", label: "Título", default: "Como chegar de carro" },
  {
    group: "Pé na estrada",
    key: "road.text",
    label: "Texto",
    default: "Rotas, tempo de viagem e paradas que valem a pena no caminho até São Gonçalo do Rio Preto.",
    long: true,
  },
  {
    group: "Pé na estrada",
    key: "road.image",
    label: "Foto",
    default: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1600&q=80",
    image: true,
  },
  { group: "Curadoria", key: "curation.title", label: "Título", default: "Como funciona a nossa curadoria" },
  {
    group: "Curadoria",
    key: "curation.subtitle",
    label: "Subtítulo",
    default: "Nenhuma hospedagem entra na Nature Explore sem passar por estas etapas.",
    long: true,
  },
] as const;

export type HomeTextKey = (typeof HOME_TEXT_FIELDS)[number]["key"];
export type HomeTexts = Record<HomeTextKey, string>;

export async function getHomeTexts(): Promise<HomeTexts> {
  await connection();
  const rows = await db.siteSetting.findMany({ where: { key: { in: HOME_TEXT_FIELDS.map((f) => f.key) } } });
  const saved = new Map(rows.map((r) => [r.key, r.value]));
  return Object.fromEntries(HOME_TEXT_FIELDS.map((f) => [f.key, saved.get(f.key) || f.default])) as HomeTexts;
}

export async function getBanners(placement: "HERO" | "FAIXA", includeInactive = false) {
  await connection();
  return db.banner.findMany({
    where: { placement, ...(includeInactive ? {} : { active: true }) },
    orderBy: [{ position: "asc" }, { createdAt: "asc" }],
  });
}
