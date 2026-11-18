"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import {
  AMENITIES,
  CURATION_STEPS,
  PROPERTY_STATUSES,
  SUSTAINABILITY_PRACTICES,
  type Curation,
  type PropertyStatus,
} from "@/lib/constants";
import { parseJsonObject, slugify } from "@/lib/format";
import { isMediaUrl, parseMediaLines } from "@/lib/media";
import { roomTotals, sanitizeRoom } from "@/lib/rooms";

export type FormState = { error?: string; ok?: boolean } | undefined;

const optionalUrl = z
  .string()
  .trim()
  .transform((v) => v || null)
  .refine((v) => v === null || isMediaUrl(v), "Use um link começando com http:// ou https://");

const optionalNumber = z
  .string()
  .trim()
  .transform((v) => (v === "" ? null : Number(v.replace(",", "."))))
  .refine((v) => v === null || Number.isFinite(v), "Coordenada inválida");

const propertySchema = z.object({
  title: z.string().trim().min(3, "Informe o nome da hospedagem"),
  slug: z.string().trim(),
  typeId: z.string().min(1, "Escolha o tipo"),
  status: z.enum(PROPERTY_STATUSES),
  cityId: z.string().min(1, "Escolha a cidade"),
  ownerId: z.string().transform((v) => v || null),
  summary: z.string().trim().min(10, "Escreva um resumo curto (mín. 10 caracteres)"),
  story: z.string().trim().min(10, "Conte a história por trás da casa"),
  hostStory: z.string().trim().transform((v) => v || null),
  maxGuests: z.coerce.number().int().min(1),
  bathrooms: z.coerce.number().int().min(0),
  pricePerNight: z.coerce.number().int().min(1, "Informe o preço por noite"),
  cleaningFee: z.coerce.number().int().min(0),
  neighborhood: z.string().trim().transform((v) => v || null),
  driveTip: z.string().trim().transform((v) => v || null),
  latitude: optionalNumber,
  longitude: optionalNumber,
  videoUrl: optionalUrl,
  instagramUrl: optionalUrl,
  images: z.string(),
  rooms: z.string(),
});

function parseImages(text: string) {
  return parseMediaLines(text).map((m, position) => ({ ...m, position }));
}

function parseRoomsInput(text: string) {
  try {
    const raw = JSON.parse(text);
    return Array.isArray(raw) ? raw.slice(0, 30).map((r, i) => sanitizeRoom(r, i)) : [];
  } catch {
    return [];
  }
}

/** Cria ou atualiza uma hospedagem (somente administração). */
export async function saveProperty(id: string | null, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const raw = Object.fromEntries(
    Object.keys(propertySchema.shape).map((k) => [k, (formData.get(k) as string | null) ?? ""]),
  );
  const parsed = propertySchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const d = parsed.data;

  const images = parseImages(d.images);
  const bad = images.find((i) => !isMediaUrl(i.url));
  if (bad) return { error: `Link de foto inválido: ${bad.url}` };
  if (d.status === "PUBLICADO") {
    if (images.length === 0) return { error: "Adicione pelo menos uma foto antes de publicar." };
    const existing = id ? await db.property.findUnique({ where: { id }, select: { curation: true } }) : null;
    const cur = parseJsonObject<Curation>(existing?.curation, {});
    if (!cur.visita || !cur.fotos) {
      return { error: "Para publicar, conclua a visita e as fotos no checklist da curadoria." };
    }
  }

  const slug = slugify(d.slug || d.title);
  const clash = await db.property.findFirst({ where: { slug, ...(id ? { id: { not: id } } : {}) } });
  if (clash) return { error: `Já existe uma hospedagem com o endereço /${slug}` };

  const type = await db.category.findFirst({ where: { id: d.typeId, kind: "HOSPEDAGEM" } });
  if (!type) return { error: "Tipo de hospedagem inválido" };
  const rooms = parseRoomsInput(d.rooms);
  if (rooms.length === 0) return { error: "Cadastre pelo menos um quarto" };
  const totals = roomTotals(rooms);

  const allowedAmenities = new Set<string>(AMENITIES);
  const allowedPractices = new Set<string>(SUSTAINABILITY_PRACTICES);
  const data = {
    title: d.title,
    slug,
    typeId: d.typeId,
    status: d.status,
    cityId: d.cityId,
    ownerId: d.ownerId,
    summary: d.summary,
    story: d.story,
    hostStory: d.hostStory,
    maxGuests: d.maxGuests,
    bedrooms: totals.bedrooms,
    beds: totals.beds,
    suites: totals.suites,
    rooms: JSON.stringify(rooms),
    bathrooms: d.bathrooms,
    pricePerNight: d.pricePerNight,
    cleaningFee: d.cleaningFee,
    neighborhood: d.neighborhood,
    driveTip: d.driveTip,
    latitude: d.latitude,
    longitude: d.longitude,
    videoUrl: d.videoUrl,
    instagramUrl: d.instagramUrl,
    petFriendly: formData.get("petFriendly") === "on",
    kidFriendly: formData.get("kidFriendly") === "on",
    featured: formData.get("featured") === "on",
    amenities: JSON.stringify(formData.getAll("amenities").map(String).filter((a) => allowedAmenities.has(a))),
    sustainability: JSON.stringify(formData.getAll("sustainability").map(String).filter((a) => allowedPractices.has(a))),
  };

  if (d.ownerId) {
    const owner = await db.user.findUnique({ where: { id: d.ownerId } });
    if (!owner || owner.role !== "OWNER") return { error: "Proprietário inválido" };
  }

  if (id) {
    await db.$transaction([
      db.property.update({ where: { id }, data }),
      db.propertyImage.deleteMany({ where: { propertyId: id } }),
      db.propertyImage.createMany({ data: images.map((i) => ({ ...i, propertyId: id })) }),
    ]);
    refresh();
    return { ok: true };
  }

  const created = await db.property.create({ data: { ...data, images: { create: images } } });
  redirect(`/admin/imoveis/${created.id}?criado=1`);
}

/** Atualiza o checklist e as notas da curadoria. */
export async function updateCuration(propertyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser(["ADMIN"]);
  const curation: Curation = {};
  for (const step of CURATION_STEPS) curation[step.key] = formData.get(step.key) === "on";
  const notes = String(formData.get("curationNotes") ?? "").trim() || null;
  await db.property.update({
    where: { id: propertyId },
    data: { curation: JSON.stringify(curation), curationNotes: notes },
  });
  refresh();
  return { ok: true };
}

/** Move a hospedagem entre as etapas (rascunho → curadoria → publicado / pausado). */
export async function setPropertyStatus(propertyId: string, status: PropertyStatus) {
  await requireUser(["ADMIN"]);
  if (!PROPERTY_STATUSES.includes(status)) throw new Error("Status inválido");
  const property = await db.property.findUnique({ where: { id: propertyId }, include: { _count: { select: { images: true } } } });
  if (!property) throw new Error("Hospedagem não encontrada");
  if (status === "PUBLICADO") {
    const cur = parseJsonObject<Curation>(property.curation, {});
    if (!cur.visita || !cur.fotos) throw new Error("Para publicar, marque a visita e as fotos no checklist");
    if (property._count.images === 0) throw new Error("Adicione fotos antes de publicar");
  }
  await db.property.update({ where: { id: propertyId }, data: { status } });
  refresh();
}

export async function deleteProperty(propertyId: string) {
  await requireUser(["ADMIN"]);
  const bookings = await db.booking.count({ where: { propertyId } });
  if (bookings > 0) throw new Error("Esta hospedagem tem reservas. Pause em vez de excluir.");
  await db.experienceKit.updateMany({ where: { propertyId }, data: { propertyId: null } });
  await db.property.delete({ where: { id: propertyId } });
  redirect("/admin/imoveis");
}

/** O proprietário envia uma sugestão de alteração; ela vai para as notas da curadoria. */
export async function suggestChange(propertyId: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const user = await requireUser(["OWNER"]);
  const property = await db.property.findUnique({ where: { id: propertyId } });
  if (!property || property.ownerId !== user.id) return { error: "Imóvel não encontrado" };
  const text = String(formData.get("suggestion") ?? "").trim();
  if (text.length < 5) return { error: "Descreva a alteração que você quer fazer" };
  const stamp = new Date().toLocaleDateString("pt-BR");
  const note = `[Sugestão de ${user.name} em ${stamp}] ${text}`;
  await db.property.update({
    where: { id: propertyId },
    data: { curationNotes: property.curationNotes ? `${property.curationNotes}\n\n${note}` : note },
  });
  refresh();
  return { ok: true };
}
