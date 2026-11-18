// Datas de calendário trafegam como "AAAA-MM-DD" (sem fuso).

export function toISODate(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** "AAAA-MM-DD" -> Date local (para o calendário). */
export function fromISODate(s: string | null | undefined): Date | undefined {
  if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return undefined;
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Date vinda do banco (meia-noite UTC) -> Date local do mesmo dia. */
export function utcToLocalDay(d: Date | string) {
  const date = new Date(d);
  return new Date(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function localNights(a?: Date, b?: Date) {
  if (!a || !b) return 0;
  return Math.max(0, Math.round((b.getTime() - a.getTime()) / 86_400_000));
}

const fmt = new Intl.DateTimeFormat("pt-BR", { day: "numeric", month: "short" });
export function shortLocal(d?: Date) {
  return d ? fmt.format(d).replace(".", "") : "";
}
