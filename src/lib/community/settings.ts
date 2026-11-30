import "server-only";
import { db } from "../db";
import { DEFAULT_RULES, type CommissionRules } from "./calc";

// Configurações do programa ficam em SiteSetting (chave → valor), como os textos da home.
// Alterar uma regra vale só para comissões NOVAS: cada comissão guarda taxa e base da criação.

export type CommunitySettings = CommissionRules & {
  minPayoutCents: number; // valor mínimo para pedir Pix (0 = sem mínimo)
  autoAmbassador: boolean; // promove a Embaixador após a primeira hospedagem concluída
  programActive: boolean; // novas adesões e novos cliques
};

export const DEFAULT_SETTINGS: CommunitySettings = {
  ...DEFAULT_RULES,
  minPayoutCents: 0,
  autoAmbassador: true,
  programActive: true,
};

const KEYS: Record<keyof CommunitySettings, string> = {
  rateBps: "community.rateBps",
  attributionDays: "community.attributionDays",
  includeCleaning: "community.includeCleaning",
  includeExtras: "community.includeExtras",
  minPayoutCents: "community.minPayoutCents",
  autoAmbassador: "community.autoAmbassador",
  programActive: "community.programActive",
};

type Reader = { siteSetting: { findMany: typeof db.siteSetting.findMany } };

export async function getCommunitySettings(client: Reader = db): Promise<CommunitySettings> {
  const rows = await client.siteSetting.findMany({ where: { key: { in: Object.values(KEYS) } } });
  const saved = new Map(rows.map((r) => [r.key, r.value]));
  const out = { ...DEFAULT_SETTINGS } as Record<string, number | boolean>;
  for (const [field, key] of Object.entries(KEYS)) {
    const v = saved.get(key);
    if (v == null) continue;
    const def = DEFAULT_SETTINGS[field as keyof CommunitySettings];
    out[field] = typeof def === "boolean" ? v === "1" : Number(v) || 0;
  }
  return out as CommunitySettings;
}

export async function saveCommunitySettings(values: CommunitySettings) {
  await db.$transaction(
    (Object.keys(KEYS) as (keyof CommunitySettings)[]).map((field) => {
      const v = values[field];
      const value = typeof v === "boolean" ? (v ? "1" : "0") : String(v);
      return db.siteSetting.upsert({ where: { key: KEYS[field] }, create: { key: KEYS[field], value }, update: { value } });
    }),
  );
}
