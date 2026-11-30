"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { municipioByIbge } from "@/lib/municipios";
import { VISITOR_COOKIE } from "@/lib/community/constants";
import { getLocale } from "@/i18n/server";
import { dictionaries } from "@/i18n/dictionaries";
import { saveOrigin } from "./engagement";

// Simulador da página inicial: registra a solicitação (com a cidade de ORIGEM do cliente,
// que não se confunde com o destino) e leva às hospedagens disponíveis.
// Não calcula transporte nem distância aqui: só registra a origem para a equipe e para as próximas etapas.

export type QuoteState = { error?: string; field?: "origin" | "dates" | "guests" | "destination" } | undefined;

const iso = /^\d{4}-\d{2}-\d{2}$/;
const schema = z.object({
  originIbge: z.coerce.number().int().positive(),
  destination: z.string().trim().max(80).default(""),
  checkIn: z.string().regex(iso).or(z.literal("")).default(""),
  checkOut: z.string().regex(iso).or(z.literal("")).default(""),
  guests: z.coerce.number().int().min(1).max(16),
});

export async function submitHomeSearch(_prev: QuoteState, formData: FormData): Promise<QuoteState> {
  const locale = await getLocale();
  const t = dictionaries[locale].search;
  const parsed = schema.safeParse({
    originIbge: formData.get("originIbge") || 0,
    destination: formData.get("destination") ?? "",
    checkIn: formData.get("checkIn") ?? "",
    checkOut: formData.get("checkOut") ?? "",
    guests: formData.get("guests"),
  });
  if (!parsed.success) {
    const field = parsed.error.issues[0].path[0];
    if (field === "originIbge") return { error: t.originRequired, field: "origin" };
    if (field === "guests") return { error: t.error, field: "guests" };
    return { error: t.datesIncomplete, field: "dates" };
  }
  const d = parsed.data;
  const origin = municipioByIbge(d.originIbge);
  if (!origin) return { error: t.originRequired, field: "origin" };

  // Datas: as duas ou nenhuma; chegada a partir de hoje; saída depois da chegada
  if (!!d.checkIn !== !!d.checkOut) return { error: t.datesIncomplete, field: "dates" };
  const checkIn = d.checkIn ? new Date(`${d.checkIn}T00:00:00Z`) : null;
  const checkOut = d.checkOut ? new Date(`${d.checkOut}T00:00:00Z`) : null;
  const today = new Date();
  today.setUTCHours(0, 0, 0, 0);
  today.setUTCDate(today.getUTCDate() - 1); // tolera fuso do navegador
  if (checkIn && checkOut && (checkIn < today || checkOut <= checkIn)) return { error: t.datesIncomplete, field: "dates" };

  const city = d.destination ? await db.city.findUnique({ where: { slug: d.destination }, select: { slug: true } }) : null;
  if (d.destination && !city) return { error: t.error, field: "destination" };

  const [user, store] = await Promise.all([getCurrentUser(), cookies()]);
  await db.quoteRequest.create({
    data: {
      originIbge: origin.ibge,
      originCity: origin.name,
      originState: origin.uf,
      destinationSlug: city?.slug ?? null,
      checkIn,
      checkOut,
      guests: d.guests,
      locale,
      userId: user?.id ?? null,
      visitorId: store.get(VISITOR_COOKIE)?.value ?? null,
    },
  });
  // Guarda a origem (cookie + perfil): pré-preenche o pedido de reserva e mostra distância quando houver coordenadas
  await saveOrigin(`${origin.name} - ${origin.uf}`);

  const params = new URLSearchParams();
  if (city) params.set("cidade", city.slug);
  if (d.checkIn && d.checkOut) {
    params.set("checkIn", d.checkIn);
    params.set("checkOut", d.checkOut);
  }
  params.set("hospedes", String(d.guests));
  redirect(`/hospedagens?${params.toString()}`);
}
