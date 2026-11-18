import "server-only";
import { cookies } from "next/headers";
import { estimateTrip, findOriginCity, roadAdvice, cityLabel, type OriginCity, type TripEstimate } from "./geo";
import type { CurrentUser } from "./auth";

export const ORIGIN_COOKIE = "ne_origem";

/** Cidade de saída do hóspede: a última informada (cookie) ou a do perfil. */
export async function getOriginText(user: CurrentUser | null) {
  const store = await cookies();
  return store.get(ORIGIN_COOKIE)?.value || user?.originCity || null;
}

export type PersonalTrip = { text: string; city: OriginCity | null; trip: TripEstimate | null; advice: string | null; mapsUrl: string | null };

export function personalTrip(text: string | null, to: { lat: number; lng: number } | null): PersonalTrip | null {
  if (!text) return null;
  const city = findOriginCity(text);
  if (!city || !to) return { text, city, trip: null, advice: null, mapsUrl: null };
  const trip = estimateTrip(city, to);
  return {
    text: cityLabel(city),
    city,
    trip,
    advice: roadAdvice(trip.minutes),
    mapsUrl: `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(`${city.name}, ${city.uf}`)}&destination=${to.lat},${to.lng}&travelmode=driving`,
  };
}
