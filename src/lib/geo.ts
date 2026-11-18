// Cidades de origem e estimativa de viagem de carro (sem API externa).
// A distância é a linha reta × fator de estrada, calibrada com rotas reais até
// São Gonçalo do Rio Preto (BH ≈ 330 km / 5h; SP ≈ 950 km). É uma estimativa.

export type OriginCity = { name: string; uf: string; lat: number; lng: number };

export const ORIGIN_CITIES: OriginCity[] = [
  // Minas Gerais
  { name: "Belo Horizonte", uf: "MG", lat: -19.917, lng: -43.934 },
  { name: "Diamantina", uf: "MG", lat: -18.241, lng: -43.6 },
  { name: "Montes Claros", uf: "MG", lat: -16.735, lng: -43.862 },
  { name: "Curvelo", uf: "MG", lat: -18.756, lng: -44.43 },
  { name: "Sete Lagoas", uf: "MG", lat: -19.466, lng: -44.247 },
  { name: "Contagem", uf: "MG", lat: -19.932, lng: -44.054 },
  { name: "Betim", uf: "MG", lat: -19.968, lng: -44.198 },
  { name: "Nova Lima", uf: "MG", lat: -19.985, lng: -43.847 },
  { name: "Santa Luzia", uf: "MG", lat: -19.77, lng: -43.851 },
  { name: "Lagoa Santa", uf: "MG", lat: -19.627, lng: -43.89 },
  { name: "Ribeirão das Neves", uf: "MG", lat: -19.767, lng: -44.087 },
  { name: "Ipatinga", uf: "MG", lat: -19.468, lng: -42.537 },
  { name: "Coronel Fabriciano", uf: "MG", lat: -19.518, lng: -42.628 },
  { name: "Governador Valadares", uf: "MG", lat: -18.851, lng: -41.949 },
  { name: "Teófilo Otoni", uf: "MG", lat: -17.857, lng: -41.505 },
  { name: "Juiz de Fora", uf: "MG", lat: -21.764, lng: -43.35 },
  { name: "Uberlândia", uf: "MG", lat: -18.918, lng: -48.277 },
  { name: "Uberaba", uf: "MG", lat: -19.747, lng: -47.932 },
  { name: "Divinópolis", uf: "MG", lat: -20.139, lng: -44.884 },
  { name: "Itabira", uf: "MG", lat: -19.619, lng: -43.227 },
  { name: "João Monlevade", uf: "MG", lat: -19.81, lng: -43.174 },
  { name: "Conselheiro Lafaiete", uf: "MG", lat: -20.66, lng: -43.786 },
  { name: "Ouro Preto", uf: "MG", lat: -20.386, lng: -43.503 },
  { name: "Barbacena", uf: "MG", lat: -21.225, lng: -43.773 },
  { name: "São João del-Rei", uf: "MG", lat: -21.136, lng: -44.261 },
  { name: "Lavras", uf: "MG", lat: -21.245, lng: -44.999 },
  { name: "Varginha", uf: "MG", lat: -21.551, lng: -45.43 },
  { name: "Pouso Alegre", uf: "MG", lat: -22.23, lng: -45.936 },
  { name: "Poços de Caldas", uf: "MG", lat: -21.787, lng: -46.561 },
  { name: "Itajubá", uf: "MG", lat: -22.425, lng: -45.452 },
  { name: "Patos de Minas", uf: "MG", lat: -18.578, lng: -46.518 },
  { name: "Araxá", uf: "MG", lat: -19.593, lng: -46.94 },
  { name: "Paracatu", uf: "MG", lat: -17.222, lng: -46.875 },
  { name: "Unaí", uf: "MG", lat: -16.357, lng: -46.906 },
  { name: "Pirapora", uf: "MG", lat: -17.345, lng: -44.942 },
  { name: "Januária", uf: "MG", lat: -15.488, lng: -44.362 },
  { name: "Bocaiúva", uf: "MG", lat: -17.108, lng: -43.815 },
  { name: "Serro", uf: "MG", lat: -18.604, lng: -43.379 },
  { name: "Conceição do Mato Dentro", uf: "MG", lat: -19.037, lng: -43.425 },
  { name: "Guanhães", uf: "MG", lat: -18.775, lng: -42.932 },
  { name: "Itamarandiba", uf: "MG", lat: -17.857, lng: -42.859 },
  { name: "Capelinha", uf: "MG", lat: -17.689, lng: -42.515 },
  // Capitais
  { name: "São Paulo", uf: "SP", lat: -23.55, lng: -46.633 },
  { name: "Rio de Janeiro", uf: "RJ", lat: -22.907, lng: -43.173 },
  { name: "Vitória", uf: "ES", lat: -20.315, lng: -40.312 },
  { name: "Brasília", uf: "DF", lat: -15.794, lng: -47.882 },
  { name: "Goiânia", uf: "GO", lat: -16.686, lng: -49.264 },
  { name: "Salvador", uf: "BA", lat: -12.971, lng: -38.501 },
  { name: "Curitiba", uf: "PR", lat: -25.428, lng: -49.273 },
  { name: "Florianópolis", uf: "SC", lat: -27.595, lng: -48.548 },
  { name: "Porto Alegre", uf: "RS", lat: -30.035, lng: -51.218 },
  { name: "Campo Grande", uf: "MS", lat: -20.469, lng: -54.62 },
  { name: "Cuiabá", uf: "MT", lat: -15.601, lng: -56.097 },
  { name: "Aracaju", uf: "SE", lat: -10.947, lng: -37.073 },
  { name: "Maceió", uf: "AL", lat: -9.666, lng: -35.735 },
  { name: "Recife", uf: "PE", lat: -8.048, lng: -34.877 },
  { name: "João Pessoa", uf: "PB", lat: -7.115, lng: -34.861 },
  { name: "Natal", uf: "RN", lat: -5.795, lng: -35.209 },
  { name: "Fortaleza", uf: "CE", lat: -3.717, lng: -38.543 },
  { name: "Teresina", uf: "PI", lat: -5.089, lng: -42.802 },
  { name: "São Luís", uf: "MA", lat: -2.53, lng: -44.303 },
  { name: "Palmas", uf: "TO", lat: -10.184, lng: -48.333 },
  { name: "Belém", uf: "PA", lat: -1.456, lng: -48.502 },
  { name: "Manaus", uf: "AM", lat: -3.119, lng: -60.022 },
  { name: "Porto Velho", uf: "RO", lat: -8.761, lng: -63.904 },
  { name: "Rio Branco", uf: "AC", lat: -9.975, lng: -67.81 },
  { name: "Boa Vista", uf: "RR", lat: 2.82, lng: -60.67 },
  { name: "Macapá", uf: "AP", lat: 0.035, lng: -51.07 },
  // Outras cidades próximas
  { name: "Campinas", uf: "SP", lat: -22.906, lng: -47.061 },
  { name: "Ribeirão Preto", uf: "SP", lat: -21.178, lng: -47.81 },
  { name: "São José dos Campos", uf: "SP", lat: -23.18, lng: -45.886 },
  { name: "Santos", uf: "SP", lat: -23.961, lng: -46.333 },
  { name: "Sorocaba", uf: "SP", lat: -23.502, lng: -47.458 },
  { name: "São José do Rio Preto", uf: "SP", lat: -20.82, lng: -49.379 },
  { name: "Franca", uf: "SP", lat: -20.539, lng: -47.401 },
  { name: "Niterói", uf: "RJ", lat: -22.883, lng: -43.104 },
  { name: "Petrópolis", uf: "RJ", lat: -22.505, lng: -43.178 },
  { name: "Volta Redonda", uf: "RJ", lat: -22.523, lng: -44.104 },
  { name: "Campos dos Goytacazes", uf: "RJ", lat: -21.754, lng: -41.324 },
  { name: "Vila Velha", uf: "ES", lat: -20.33, lng: -40.292 },
  { name: "Serra", uf: "ES", lat: -20.128, lng: -40.307 },
  { name: "Cachoeiro de Itapemirim", uf: "ES", lat: -20.849, lng: -41.113 },
  { name: "Linhares", uf: "ES", lat: -19.391, lng: -40.072 },
  { name: "Anápolis", uf: "GO", lat: -16.327, lng: -48.953 },
  { name: "Vitória da Conquista", uf: "BA", lat: -14.866, lng: -40.844 },
  { name: "Feira de Santana", uf: "BA", lat: -12.267, lng: -38.966 },
  { name: "Porto Seguro", uf: "BA", lat: -16.449, lng: -39.065 },
];

export const cityLabel = (c: { name: string; uf: string }) => `${c.name} - ${c.uf}`;

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Aceita "Belo Horizonte", "belo horizonte - mg", "Belo Horizonte/MG"… */
export function findOriginCity(text: string | null | undefined): OriginCity | null {
  if (!text) return null;
  const raw = text.trim();
  const ufMatch = raw.match(/[\s,/-]+([A-Za-z]{2})\s*$/);
  const uf = ufMatch?.[1].toUpperCase();
  const name = norm(ufMatch ? raw.slice(0, ufMatch.index) : raw);
  const candidates = ORIGIN_CITIES.filter((c) => norm(c.name) === name);
  if (candidates.length === 0) return null;
  return candidates.find((c) => c.uf === uf) ?? candidates[0];
}

function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export type TripEstimate = { km: number; minutes: number; label: string };

export function formatDuration(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  return m ? `${h}h${String(m).padStart(2, "0")}` : `${h}h`;
}

export function estimateTrip(from: { lat: number; lng: number }, to: { lat: number; lng: number }): TripEstimate {
  const straight = haversineKm(from, to);
  const km = Math.max(5, Math.round((straight * 1.3 + (straight > 15 ? 40 : 0)) / 5) * 5);
  // Média de 70 km/h + 15 min de folga; arredonda para 15 minutos
  const minutes = Math.max(15, Math.round(((km / 70) * 60 + 15) / 15) * 15);
  return { km, minutes, label: `${km} km · ${formatDuration(minutes)}` };
}

/** Dicas de estrada conforme o tempo de viagem (tom de viagem em família). */
export function roadAdvice(minutes: number) {
  if (minutes > 9 * 60) return "Viagem longa: vale dividir em dois dias e transformar o caminho em parte das férias.";
  if (minutes > 4 * 60) return "Planeje paradas a cada 2 horas. Com crianças, a viagem fica mais leve (e mais divertida).";
  return "Dá para sair depois do café e chegar a tempo do almoço.";
}
