import "server-only";
import data from "@/data/municipios-ibge.json";

// Municípios brasileiros (IBGE, 5.571). Fonte: servicodados.ibge.gov.br/api/v1/localidades/municipios
// Cada item: [código IBGE, nome, UF]. O código IBGE resolve homônimos (ex.: "Bom Jesus" existe em 5 estados).

export type Municipio = { ibge: number; name: string; uf: string };

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, " ")
    .replace(/\s+/g, " ")
    .trim();

const ALL: (Municipio & { key: string })[] = (data as [number, string, string][]).map(([ibge, name, uf]) => ({ ibge, name, uf, key: norm(name) }));
const BY_IBGE = new Map(ALL.map((m) => [m.ibge, m]));

/** Sugestões enquanto a pessoa digita. Aceita "belo hor", "Bom Jesus MG", "sao goncalo". */
export function searchMunicipios(query: string, limit = 8): Municipio[] {
  const raw = query.trim();
  if (raw.length < 2) return [];
  const ufMatch = raw.match(/(?:^|[\s,/-])([A-Za-z]{2})$/);
  const uf = ufMatch && raw.length > 3 ? ufMatch[1].toUpperCase() : null;
  const q = norm(uf ? raw.slice(0, ufMatch!.index) : raw) || norm(raw);
  const scored: { m: Municipio; score: number }[] = [];
  for (const m of ALL) {
    if (uf && m.uf !== uf && norm(raw) !== m.key) continue;
    let score = -1;
    if (m.key === q) score = 0;
    else if (m.key.startsWith(q)) score = 1;
    else if (m.key.includes(` ${q}`)) score = 2;
    else if (m.key.includes(q)) score = 3;
    if (score >= 0) scored.push({ m, score });
  }
  return scored
    .sort((a, b) => a.score - b.score || a.m.name.length - b.m.name.length || a.m.name.localeCompare(b.m.name, "pt-BR") || a.m.uf.localeCompare(b.m.uf))
    .slice(0, limit)
    .map(({ m }) => ({ ibge: m.ibge, name: m.name, uf: m.uf }));
}

export function municipioByIbge(ibge: number): Municipio | null {
  const m = BY_IBGE.get(ibge);
  return m ? { ibge: m.ibge, name: m.name, uf: m.uf } : null;
}

/** "Belo Horizonte - MG" → município (só quando nome + UF identificam um único município). */
export function municipioByLabel(label: string | null | undefined): Municipio | null {
  if (!label) return null;
  const m = label.trim().match(/^(.*?)[\s,/-]+([A-Za-z]{2})$/);
  if (!m) return null;
  const key = norm(m[1]);
  const uf = m[2].toUpperCase();
  const found = ALL.find((x) => x.key === key && x.uf === uf);
  return found ? { ibge: found.ibge, name: found.name, uf: found.uf } : null;
}
