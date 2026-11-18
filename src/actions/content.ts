"use server";

import bcrypt from "bcryptjs";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CONTENT_STATUSES, DIFFICULTIES } from "@/lib/constants";
import { slugify } from "@/lib/format";
import { isMediaUrl, parseMediaLines } from "@/lib/media";
import type { FormState } from "./properties";

/** Campo "images" do formulário: a primeira foto é a capa, as demais vão para a galeria. */
function parsePhotos(text: string): { imageUrl: string; gallery: string } | { error: string } {
  const urls = parseMediaLines(text).map((m) => m.url);
  if (urls.length === 0) return { error: "Adicione pelo menos uma foto" };
  const bad = urls.find((u) => !isMediaUrl(u));
  if (bad) return { error: `Foto inválida: ${bad}` };
  return { imageUrl: urls[0], gallery: JSON.stringify(urls.slice(1)) };
}

const optionalVideo = z
  .string()
  .trim()
  .transform((v) => v || null)
  .refine((v) => v === null || isMediaUrl(v), "Vídeo: use um link (https://…) ou envie um arquivo");
const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);

function pick(formData: FormData, keys: string[]) {
  return Object.fromEntries(keys.map((k) => [k, (formData.get(k) as string | null) ?? ""]));
}

// ---------- Experiências ----------

const experienceSchema = z.object({
  title: z.string().trim().min(3, "Informe o nome da experiência"),
  slug: z.string().trim(),
  categoryId: z.string().min(1, "Escolha a categoria"),
  status: z.enum(CONTENT_STATUSES),
  cityId: z.string().min(1, "Escolha a cidade"),
  summary: z.string().trim().min(10, "Escreva um resumo curto"),
  description: z.string().trim().min(10, "Descreva a experiência"),
  durationHours: z.coerce.number().positive("Duração inválida"),
  pricePerPerson: z.coerce.number().int().min(0),
  difficulty: z.enum(DIFFICULTIES),
  minAge: z.coerce.number().int().min(0),
  includes: z.string(),
  meetingPoint: z.string().trim().transform((v) => v || null),
  partnerName: z.string().trim().transform((v) => v || null),
  images: z.string(),
  videoUrl: optionalVideo,
});

export async function saveExperience(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const parsed = experienceSchema.safeParse(pick(formData, Object.keys(experienceSchema.shape)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { includes, images, ...d } = parsed.data;
  const photos = parsePhotos(images);
  if ("error" in photos) return photos;
  const category = await db.category.findFirst({ where: { id: d.categoryId, kind: "EXPERIENCIA" } });
  if (!category) return { error: "Categoria inválida" };
  const slug = slugify(d.slug || d.title);
  const clash = await db.experience.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) } });
  if (clash) return { error: `Já existe uma experiência com o endereço /${slug}` };
  const data = { ...d, ...photos, slug, includes: JSON.stringify(lines(includes)) };

  if (id) {
    await db.experience.update({ where: { id }, data });
    refresh();
    return { ok: true };
  }
  await db.experience.create({ data });
  redirect("/admin/experiencias");
}

// ---------- Kits ----------

const kitSchema = z.object({
  title: z.string().trim().min(3, "Informe o nome do kit"),
  slug: z.string().trim(),
  status: z.enum(CONTENT_STATUSES),
  cityId: z.string().min(1, "Escolha a cidade"),
  propertyId: z.string().transform((v) => v || null),
  summary: z.string().trim().min(10, "Escreva um resumo curto"),
  description: z.string().trim().min(10, "Descreva o roteiro"),
  days: z.coerce.number().int().min(1),
  price: z.coerce.number().int().min(0),
  maxPeople: z.coerce.number().int().min(1),
  images: z.string(),
});

export async function saveKit(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const parsed = kitSchema.safeParse(pick(formData, Object.keys(kitSchema.shape)));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { images, ...d } = parsed.data;
  const photos = parsePhotos(images);
  if ("error" in photos) return photos;
  const slug = slugify(d.slug || d.title);
  const clash = await db.experienceKit.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) } });
  if (clash) return { error: `Já existe um kit com o endereço /${slug}` };

  // Itens: experiência marcada + dia escolhido (item_<expId> = "on", day_<expId> = "2")
  const items: { experienceId: string; day: number }[] = [];
  for (const [key, value] of formData.entries()) {
    if (key.startsWith("item_") && value === "on") {
      const experienceId = key.slice(5);
      const day = Math.min(d.days, Math.max(1, Number(formData.get(`day_${experienceId}`)) || 1));
      items.push({ experienceId, day });
    }
  }
  if (items.length === 0) return { error: "Escolha pelo menos uma experiência para o kit" };
  const valid = await db.experience.count({ where: { id: { in: items.map((i) => i.experienceId) } } });
  if (valid !== items.length) return { error: "Experiência inválida no kit" };

  const data = { ...d, ...photos, slug };
  if (id) {
    await db.$transaction([
      db.experienceKit.update({ where: { id }, data }),
      db.kitItem.deleteMany({ where: { kitId: id } }),
      db.kitItem.createMany({ data: items.map((i) => ({ ...i, kitId: id })) }),
    ]);
    refresh();
    return { ok: true };
  }
  await db.experienceKit.create({ data: { ...data, items: { create: items } } });
  redirect("/admin/kits");
}

// ---------- Usuários ----------

const ownerSchema = z.object({
  name: z.string().trim().min(2, "Informe o nome"),
  email: z.string().trim().toLowerCase().email("E-mail inválido"),
  phone: z.string().trim().transform((v) => v || null),
  password: z.string().min(6, "Senha provisória com pelo menos 6 caracteres"),
});

export async function createOwner(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const parsed = ownerSchema.safeParse(pick(formData, ["name", "email", "phone", "password"]));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;
  if (await db.user.findUnique({ where: { email: d.email } })) return { error: "Já existe uma conta com esse e-mail" };
  await db.user.create({
    data: { name: d.name, email: d.email, phone: d.phone, role: "OWNER", passwordHash: await bcrypt.hash(d.password, 10) },
  });
  refresh();
  return { ok: true };
}

export async function setUserRole(userId: string, role: "GUEST" | "OWNER") {
  const admin = await requireUser(["ADMIN"]);
  if (userId === admin.id) throw new Error("Você não pode mudar o seu próprio perfil");
  const user = await db.user.findUnique({ where: { id: userId } });
  if (!user || user.role === "ADMIN") throw new Error("Usuário inválido");
  if (role === "GUEST" && (await db.property.count({ where: { ownerId: userId } })) > 0) {
    throw new Error("Este proprietário ainda tem imóveis vinculados");
  }
  await db.user.update({ where: { id: userId }, data: { role } });
  refresh();
}
