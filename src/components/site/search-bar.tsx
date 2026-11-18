"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DayPicker, type DateRange } from "react-day-picker";
import { ptBR } from "react-day-picker/locale";
import { Minus, Plus, Search } from "lucide-react";
import { shortLocal, toISODate } from "@/lib/dates";
import { cn } from "@/lib/format";

type Panel = "dates" | "guests" | null;

export function SearchBar({ cities, compact = false }: { cities: { slug: string; name: string }[]; compact?: boolean }) {
  const router = useRouter();
  const [city, setCity] = useState(cities[0]?.slug ?? "");
  const [range, setRange] = useState<DateRange | undefined>();
  const [guests, setGuests] = useState(2);
  const [panel, setPanel] = useState<Panel>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [today] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setPanel(null);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const params = new URLSearchParams();
    if (city) params.set("cidade", city);
    if (range?.from && range?.to) {
      params.set("checkIn", toISODate(range.from));
      params.set("checkOut", toISODate(range.to));
    }
    params.set("hospedes", String(guests));
    setPanel(null);
    router.push(`/hospedagens?${params.toString()}`);
  }

  const segment = "flex-1 rounded-full px-6 py-3 text-left transition-colors hover:bg-sand-100";
  const active = "bg-white shadow-lg hover:bg-white";

  return (
    <div ref={ref} className="relative w-full">
      <form
        onSubmit={submit}
        className={cn(
          "flex flex-col gap-1 rounded-3xl border border-line bg-white p-2 shadow-[0_6px_24px_rgba(0,0,0,0.08)] md:flex-row md:items-center md:rounded-full",
          panel && "md:bg-sand-100",
          compact && "shadow-sm",
        )}
      >
        <label className={cn(segment, "cursor-pointer")}>
          <span className="block text-xs font-semibold">Destino</span>
          <select
            value={city}
            onChange={(e) => setCity(e.target.value)}
            className="w-full cursor-pointer appearance-none bg-transparent text-sm text-muted focus:outline-none"
          >
            {cities.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <span className="hidden h-8 w-px bg-line md:block" />
        <button type="button" onClick={() => setPanel(panel === "dates" ? null : "dates")} className={cn(segment, panel === "dates" && active)}>
          <span className="block text-xs font-semibold">Datas</span>
          <span className="block text-sm text-muted">
            {range?.from ? `${shortLocal(range.from)}${range.to ? ` – ${shortLocal(range.to)}` : ""}` : "Quando vocês vão?"}
          </span>
        </button>
        <span className="hidden h-8 w-px bg-line md:block" />
        <div className={cn("flex flex-1 items-center gap-2 rounded-full pr-1 transition-colors", panel === "guests" ? active : "hover:bg-sand-100")}>
          <button type="button" onClick={() => setPanel(panel === "guests" ? null : "guests")} className="flex-1 px-6 py-3 text-left">
            <span className="block text-xs font-semibold">Quem vai</span>
            <span className="block text-sm text-muted">{guests === 1 ? "1 pessoa" : `${guests} pessoas`}</span>
          </button>
          <button
            type="submit"
            className="flex h-12 items-center gap-2 rounded-full bg-clay-500 px-5 font-semibold text-white transition-colors hover:bg-clay-600"
          >
            <Search className="h-4 w-4" strokeWidth={2.5} />
            <span className="md:hidden lg:inline">Buscar</span>
          </button>
        </div>
      </form>

      {panel === "dates" && (
        <div className="absolute left-1/2 z-30 mt-3 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 overflow-x-auto rounded-3xl border border-line bg-white p-4 shadow-2xl sm:p-6">
          <DayPicker
            mode="range"
            locale={ptBR}
            numberOfMonths={2}
            selected={range}
            onSelect={setRange}
            disabled={{ before: today }}
            className="[&_.rdp-months]:flex-nowrap"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRange(undefined)} className="rounded-lg px-3 py-2 text-sm font-semibold underline">
              Limpar
            </button>
            <button type="button" onClick={() => setPanel(null)} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">
              Pronto
            </button>
          </div>
        </div>
      )}

      {panel === "guests" && (
        <div className="absolute right-0 z-30 mt-3 w-full rounded-3xl border border-line bg-white p-6 shadow-2xl md:w-80">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">Pessoas</p>
              <p className="text-sm text-muted">Adultos e crianças</p>
            </div>
            <Counter value={guests} onChange={setGuests} min={1} max={16} />
          </div>
        </div>
      )}
    </div>
  );
}

export function Counter({ value, onChange, min, max }: { value: number; onChange: (n: number) => void; min: number; max: number }) {
  const btn = "flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink transition-colors hover:border-ink disabled:opacity-30 disabled:hover:border-line";
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Diminuir">
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-5 text-center text-sm font-medium tabular-nums">{value}</span>
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Aumentar">
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
