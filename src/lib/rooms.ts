import { BED_TYPES, type BedKey, type Room } from "./constants";

export function parseRooms(value: string | null | undefined): Room[] {
  if (!value) return [];
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((r, i) => sanitizeRoom(r, i));
  } catch {
    return [];
  }
}

export function sanitizeRoom(r: unknown, i: number): Room {
  const o = (r && typeof r === "object" ? r : {}) as Record<string, unknown>;
  const bedsIn = (o.beds && typeof o.beds === "object" ? o.beds : {}) as Record<string, unknown>;
  const beds: Partial<Record<BedKey, number>> = {};
  for (const b of BED_TYPES) {
    const n = Math.max(0, Math.min(10, Math.floor(Number(bedsIn[b.key]) || 0)));
    if (n) beds[b.key] = n;
  }
  const name = typeof o.name === "string" && o.name.trim() ? o.name.trim().slice(0, 60) : `Quarto ${i + 1}`;
  return { name, suite: o.suite === true, beds };
}

export function bedCount(room: Room) {
  return BED_TYPES.reduce((s, b) => s + (room.beds[b.key] ?? 0), 0);
}

export function sleepsIn(room: Room) {
  return BED_TYPES.reduce((s, b) => s + (room.beds[b.key] ?? 0) * b.people, 0);
}

/** "1 cama de casal e 1 cama de solteiro" */
export function describeBeds(room: Room) {
  const parts = BED_TYPES.filter((b) => room.beds[b.key]).map((b) => {
    const n = room.beds[b.key]!;
    return `${n} ${n === 1 ? b.one : b.many}`;
  });
  if (parts.length === 0) return "Sem camas cadastradas";
  if (parts.length === 1) return parts[0];
  return `${parts.slice(0, -1).join(", ")} e ${parts.at(-1)}`;
}

export function roomTotals(rooms: Room[]) {
  return {
    bedrooms: rooms.length,
    beds: rooms.reduce((s, r) => s + bedCount(r), 0),
    suites: rooms.filter((r) => r.suite).length,
    sleeps: rooms.reduce((s, r) => s + sleepsIn(r), 0),
  };
}
