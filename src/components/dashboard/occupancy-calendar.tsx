import { cn } from "@/lib/format";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];
const monthName = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric", timeZone: "UTC" });

export function OccupancyCalendar({
  from,
  months,
  confirmed,
  pending,
  today,
}: {
  from: Date;
  months: number;
  confirmed: string[];
  pending: string[];
  today: string;
}) {
  const c = new Set(confirmed);
  const p = new Set(pending);
  return (
    <div>
      <div className="grid gap-6 sm:grid-cols-2">
        {Array.from({ length: months }).map((_, m) => {
          const first = new Date(Date.UTC(from.getUTCFullYear(), from.getUTCMonth() + m, 1));
          const days = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
          const offset = first.getUTCDay();
          return (
            <div key={m}>
              <p className="mb-2 text-sm font-semibold capitalize">{monthName.format(first)}</p>
              <div className="grid grid-cols-7 gap-1 text-center text-xs">
                {WEEKDAYS.map((w, i) => (
                  <span key={i} className="py-1 text-muted">
                    {w}
                  </span>
                ))}
                {Array.from({ length: offset }).map((_, i) => (
                  <span key={`e${i}`} />
                ))}
                {Array.from({ length: days }).map((_, i) => {
                  const key = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), i + 1)).toISOString().slice(0, 10);
                  const state = c.has(key) ? "c" : p.has(key) ? "p" : null;
                  return (
                    <span
                      key={key}
                      title={state === "c" ? "Reservado" : state === "p" ? "Pedido pendente" : "Livre"}
                      className={cn(
                        "flex aspect-square items-center justify-center rounded-md tabular-nums",
                        state === "c" && "bg-forest-700 font-semibold text-white",
                        state === "p" && "bg-amber-100 font-semibold text-amber-900",
                        !state && key < today && "text-muted/50",
                        key === today && "ring-2 ring-clay-500",
                      )}
                    >
                      {i + 1}
                    </span>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-4 flex flex-wrap gap-4 text-xs text-muted">
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-forest-700" /> Reservado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded bg-amber-100 ring-1 ring-amber-200" /> Pedido pendente
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded ring-2 ring-clay-500" /> Hoje
        </span>
      </div>
    </div>
  );
}
