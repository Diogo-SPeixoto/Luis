"use server";

import { refresh } from "next/cache";
import { db } from "@/lib/db";
import { cookies } from "next/headers";
import { getCurrentUser } from "@/lib/auth";
import { cityLabel, findOriginCity } from "@/lib/geo";
import { ORIGIN_COOKIE } from "@/lib/origin";

export async function toggleFavorite(propertyId: string): Promise<{ favorited?: boolean; needsLogin?: boolean }> {
  const user = await getCurrentUser();
  if (!user) return { needsLogin: true };
  const key = { userId_propertyId: { userId: user.id, propertyId } };
  const existing = await db.favorite.findUnique({ where: key });
  if (existing) {
    await db.favorite.delete({ where: key });
  } else {
    await db.favorite.create({ data: { userId: user.id, propertyId } });
  }
  refresh();
  return { favorited: !existing };
}

/** Conta uma visualização da página da hospedagem (alimenta o painel do proprietário). */
export async function recordView(propertyId: string) {
  const user = await getCurrentUser();
  // Não conta visitas da administração nem do próprio dono
  if (user?.role === "ADMIN") return;
  const property = await db.property.findUnique({ where: { id: propertyId }, select: { ownerId: true, status: true } });
  if (!property || property.status !== "PUBLICADO" || property.ownerId === user?.id) return;
  await db.propertyView.create({ data: { propertyId } });
}

/** Guarda a cidade de onde a família sai (cookie + perfil) para personalizar distância e tempo. */
export async function setOrigin(formData: FormData) {
  const text = String(formData.get("origin") ?? "").trim().slice(0, 80);
  await saveOrigin(text);
  refresh();
}

export async function saveOrigin(text: string) {
  const store = await cookies();
  if (!text) {
    store.delete(ORIGIN_COOKIE);
    return;
  }
  const city = findOriginCity(text);
  const label = city ? cityLabel(city) : text;
  store.set(ORIGIN_COOKIE, label, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
  const user = await getCurrentUser();
  if (user) await db.user.update({ where: { id: user.id }, data: { originCity: label } });
}
