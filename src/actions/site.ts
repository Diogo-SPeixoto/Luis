"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CATEGORY_KINDS } from "@/lib/constants";
import { CATEGORY_ICONS } from "@/lib/icons";
import { slugify } from "@/lib/format";
import { isMediaUrl, parseMediaLines } from "@/lib/media";
import { HOME_TEXT_FIELDS } from "@/lib/home-content";
import type { FormState } from "./properties";

// ---------- Categorias (tipos de hospedagem e de experiência) ----------

const categorySchema = z.object({
  kind: z.enum(CATEGORY_KINDS),
  name: z.string().trim().min(2, "Informe o nome").max(40),
  plural: z
    .string()
    .trim()
    .max(40)
    .transform((v) => v || null),
  icon: z.string().refine((v) => v in CATEGORY_ICONS, "Ícone inválido"),
});

export async function saveCategory(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const parsed = categorySchema.safeParse({
    kind: formData.get("kind"),
    name: formData.get("name") ?? "",
    plural: formData.get("plural") ?? "",
    icon: formData.get("icon") ?? "",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  const slug = slugify(d.name);
  if (!slug) return { error: "Nome inválido" };
  const clash = await db.category.findFirst({ where: { kind: d.kind, slug, ...(id ? { id: { not: id } } : {}) } });
  if (clash) return { error: `Já existe a categoria "${clash.name}"` };

  if (id) {
    // O endereço (slug) não muda ao renomear, para não quebrar links já divulgados
    await db.category.update({ where: { id }, data: { name: d.name, plural: d.plural, icon: d.icon } });
  } else {
    const last = await db.category.findFirst({ where: { kind: d.kind }, orderBy: { position: "desc" } });
    await db.category.create({ data: { ...d, slug, position: (last?.position ?? -1) + 1 } });
  }
  refresh();
  return { ok: true };
}

export async function deleteCategory(id: string) {
  await requireUser(["ADMIN"]);
  const cat = await db.category.findUnique({
    where: { id },
    include: { _count: { select: { properties: true, experiences: true } } },
  });
  if (!cat) return;
  const used = cat._count.properties + cat._count.experiences;
  if (used > 0) throw new Error(`Em uso por ${used} ${used === 1 ? "item" : "itens"}. Troque a categoria deles antes de excluir.`);
  await db.category.delete({ where: { id } });
  refresh();
}

export async function moveCategory(id: string, direction: -1 | 1) {
  await requireUser(["ADMIN"]);
  const cat = await db.category.findUnique({ where: { id } });
  if (!cat) return;
  const list = await db.category.findMany({ where: { kind: cat.kind }, orderBy: [{ position: "asc" }, { name: "asc" }] });
  const i = list.findIndex((c) => c.id === id);
  const j = i + direction;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((c, position) => db.category.update({ where: { id: c.id }, data: { position } })));
  refresh();
}

// ---------- Banners da página inicial ----------

const optional = z
  .string()
  .trim()
  .max(200)
  .transform((v) => v || null);

const bannerSchema = z.object({
  placement: z.enum(["HERO", "FAIXA"]),
  eyebrow: optional,
  title: z.string().trim().min(3, "Informe o título").max(120),
  subtitle: z
    .string()
    .trim()
    .max(300)
    .transform((v) => v || null),
  image: z.string(),
  ctaLabel: optional,
  ctaHref: optional.refine((v) => v === null || v.startsWith("/") || /^https?:\/\//.test(v), "Link do botão: use /pagina ou https://…"),
});

export async function saveBanner(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const parsed = bannerSchema.safeParse(Object.fromEntries(Object.keys(bannerSchema.shape).map((k) => [k, formData.get(k) ?? ""])));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { image, ...d } = parsed.data;
  const imageUrl = parseMediaLines(image)[0]?.url;
  if (!imageUrl || !isMediaUrl(imageUrl)) return { error: "Escolha a foto do banner" };
  if (!!d.ctaLabel !== !!d.ctaHref) return { error: "Para mostrar o botão, preencha o texto e o link" };
  const data = { ...d, imageUrl, active: formData.get("active") === "on" };

  if (id) {
    await db.banner.update({ where: { id }, data });
  } else {
    const last = await db.banner.findFirst({ where: { placement: d.placement }, orderBy: { position: "desc" } });
    await db.banner.create({ data: { ...data, position: (last?.position ?? -1) + 1 } });
  }
  refresh();
  return { ok: true };
}

export async function deleteBanner(id: string) {
  await requireUser(["ADMIN"]);
  await db.banner.delete({ where: { id } });
  refresh();
}

export async function toggleBanner(id: string) {
  await requireUser(["ADMIN"]);
  const b = await db.banner.findUnique({ where: { id } });
  if (!b) return;
  await db.banner.update({ where: { id }, data: { active: !b.active } });
  refresh();
}

export async function moveBanner(id: string, direction: -1 | 1) {
  await requireUser(["ADMIN"]);
  const b = await db.banner.findUnique({ where: { id } });
  if (!b) return;
  const list = await db.banner.findMany({ where: { placement: b.placement }, orderBy: [{ position: "asc" }, { createdAt: "asc" }] });
  const i = list.findIndex((x) => x.id === id);
  const j = i + direction;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j], list[i]];
  await db.$transaction(list.map((x, position) => db.banner.update({ where: { id: x.id }, data: { position } })));
  refresh();
}

// ---------- Textos da página inicial ----------

export async function saveHomeTexts(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const ops = [];
  for (const f of HOME_TEXT_FIELDS) {
    let value = String(formData.get(f.key) ?? "").trim().slice(0, 600);
    if ("image" in f && f.image) value = parseMediaLines(value)[0]?.url ?? "";
    if (value && "image" in f && f.image && !isMediaUrl(value)) return { error: `${f.group}: foto inválida` };
    // Vazio ou igual ao padrão = volta a usar o padrão
    ops.push(
      !value || value === f.default
        ? db.siteSetting.deleteMany({ where: { key: f.key } })
        : db.siteSetting.upsert({ where: { key: f.key }, create: { key: f.key, value }, update: { value } }),
    );
  }
  await db.$transaction(ops);
  refresh();
  return { ok: true };
}
