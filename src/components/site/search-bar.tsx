"use client";

import { useActionState, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { DayPicker, type DateRange } from "react-day-picker";
import { enUS, ptBR } from "react-day-picker/locale";
import { MapPin, Minus, Plus, Search, X } from "lucide-react";
import { submitHomeSearch, type QuoteState } from "@/actions/quote";
import { toISODate } from "@/lib/dates";
import { cn } from "@/lib/format";
import { useI18n } from "@/i18n/client";
import { pl } from "@/i18n/config";
import { shortLocalL } from "@/i18n/format";

type Panel = "dates" | "guests" | null;
export type OriginValue = { ibge: number; name: string; uf: string };

/**
 * Busca/simulador. Na página inicial (withOrigin) pede a cidade de saída, registra a solicitação
 * no servidor e leva às hospedagens. Nas outras páginas, só filtra (comportamento original).
 */
export function SearchBar({
  cities,
  compact = false,
  withOrigin = false,
  initialOrigin = null,
}: {
  cities: { slug: string; name: string }[];
  compact?: boolean;
  withOrigin?: boolean;
  initialOrigin?: OriginValue | null;
}) {
  const { t, locale } = useI18n();
  const s = t.search;
  const router = useRouter();
  const [state, formAction, pending] = useActionState<QuoteState, FormData>(submitHomeSearch, undefined);
  const [city, setCity] = useState(cities[0]?.slug ?? "");
  const [range, setRange] = useState<DateRange | undefined>();
  const [guests, setGuests] = useState(2);
  const [origin, setOrigin] = useState<OriginValue | null>(initialOrigin);
  const [panel, setPanel] = useState<Panel>(null);
  const [localError, setLocalError] = useState<QuoteState>(undefined);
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

  const error = localError ?? state;

  // Busca simples (sem registro): páginas internas
  function submitPlain(e: React.FormEvent) {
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

  // Validação no navegador antes de enviar (o servidor valida de novo)
  function validate(e: React.FormEvent<HTMLFormElement>) {
    setLocalError(undefined);
    if (!origin) {
      e.preventDefault();
      setLocalError({ error: s.originRequired, field: "origin" });
      return;
    }
    if (range?.from && !range.to) {
      e.preventDefault();
      setLocalError({ error: s.datesIncomplete, field: "dates" });
      setPanel("dates");
      return;
    }
    setPanel(null);
  }

  const segment = "flex-1 rounded-full px-6 py-3 text-left transition-colors hover:bg-sand-100";
  const active = "bg-white shadow-lg hover:bg-white";
  const datesLabel = range?.from ? `${shortLocalL(range.from, locale)}${range.to ? ` – ${shortLocalL(range.to, locale)}` : ""}` : s.whenGoing;

  return (
    <div ref={ref} className="relative w-full">
      <form
        action={withOrigin ? formAction : undefined}
        onSubmit={withOrigin ? validate : submitPlain}
        noValidate
        className={cn(
          "flex flex-col gap-1 rounded-3xl border border-line bg-white p-2 shadow-[0_6px_24px_rgba(0,0,0,0.08)]",
          withOrigin ? "lg:flex-row lg:items-center lg:rounded-full" : "md:flex-row md:items-center md:rounded-full",
          panel && "md:bg-sand-100",
          compact && "shadow-sm",
        )}
      >
        {withOrigin && (
          <>
            <input type="hidden" name="originIbge" value={origin?.ibge ?? ""} />
            <input type="hidden" name="destination" value={city} />
            <input type="hidden" name="checkIn" value={range?.from && range?.to ? toISODate(range.from) : range?.from ? toISODate(range.from) : ""} />
            <input type="hidden" name="checkOut" value={range?.to ? toISODate(range.to) : ""} />
            <input type="hidden" name="guests" value={guests} />
            <OriginField
              value={origin}
              onChange={(v) => {
                setOrigin(v);
                if (v && error?.field === "origin") setLocalError(undefined);
              }}
              invalid={error?.field === "origin"}
            />
            <span className="hidden h-8 w-px bg-line lg:block" />
          </>
        )}
        {/* Com um único destino, não há o que escolher: o campo só aparece quando houver mais de um. */}
        {cities.length > 1 && (
          <>
            <label className={cn(segment, "cursor-pointer")}>
              <span className="block text-xs font-semibold">{s.destination}</span>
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
            <span className={cn("hidden h-8 w-px bg-line", withOrigin ? "lg:block" : "md:block")} />
          </>
        )}
        <button
          type="button"
          onClick={() => setPanel(panel === "dates" ? null : "dates")}
          aria-expanded={panel === "dates"}
          className={cn(segment, panel === "dates" && active, error?.field === "dates" && "ring-2 ring-red-300")}
        >
          <span className="block text-xs font-semibold">{s.dates}</span>
          <span className="block text-sm text-muted">{datesLabel}</span>
        </button>
        <span className={cn("hidden h-8 w-px bg-line", withOrigin ? "lg:block" : "md:block")} />
        <div className={cn("flex flex-1 items-center gap-2 rounded-full pr-1 transition-colors", panel === "guests" ? active : "hover:bg-sand-100")}>
          <button type="button" onClick={() => setPanel(panel === "guests" ? null : "guests")} aria-expanded={panel === "guests"} className="flex-1 px-6 py-3 text-left">
            <span className="block text-xs font-semibold">{s.who}</span>
            <span className="block text-sm text-muted">{pl(guests, t.common.people_one, t.common.people_other)}</span>
          </button>
          <button
            type="submit"
            disabled={pending}
            className="flex h-12 items-center gap-2 rounded-full bg-clay-500 px-5 font-semibold text-white transition-colors hover:bg-clay-600 disabled:opacity-70"
          >
            <Search className="h-4 w-4" strokeWidth={2.5} />
            <span className={withOrigin ? "lg:hidden xl:inline" : "md:hidden lg:inline"}>{pending ? s.searching : s.search}</span>
          </button>
        </div>
      </form>

      {error?.error && (
        <p role="alert" className="mt-2 rounded-xl bg-red-50 px-4 py-2 text-sm text-red-700 ring-1 ring-red-100">
          {error.error}
        </p>
      )}

      {panel === "dates" && (
        <div className="absolute left-1/2 z-30 mt-3 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 overflow-x-auto rounded-3xl border border-line bg-white p-4 shadow-2xl sm:p-6">
          <DayPicker
            mode="range"
            locale={locale === "en" ? enUS : ptBR}
            numberOfMonths={2}
            selected={range}
            onSelect={(r) => {
              setRange(r);
              if (error?.field === "dates") setLocalError(undefined);
            }}
            disabled={{ before: today }}
            className="[&_.rdp-months]:flex-nowrap"
          />
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" onClick={() => setRange(undefined)} className="rounded-lg px-3 py-2 text-sm font-semibold underline">
              {t.common.clear}
            </button>
            <button type="button" onClick={() => setPanel(null)} className="rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white">
              {t.common.done}
            </button>
          </div>
        </div>
      )}

      {panel === "guests" && (
        <div className="absolute right-0 z-30 mt-3 w-full rounded-3xl border border-line bg-white p-6 shadow-2xl md:w-80">
          <div className="flex items-center justify-between">
            <div>
              <p className="font-semibold">{s.people}</p>
              <p className="text-sm text-muted">{s.peopleHint}</p>
            </div>
            <Counter value={guests} onChange={setGuests} min={1} max={16} />
          </div>
        </div>
      )}
    </div>
  );
}

/** Campo "De qual cidade você está saindo?" com sugestões de municípios (nome + UF, código IBGE). */
function OriginField({ value, onChange, invalid }: { value: OriginValue | null; onChange: (v: OriginValue | null) => void; invalid: boolean }) {
  const { t } = useI18n();
  const s = t.search;
  const listId = useId();
  const [text, setText] = useState(value ? `${value.name} - ${value.uf}` : "");
  const [items, setItems] = useState<OriginValue[]>([]);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Sem busca: a lista só aparece com 2+ letras e sem cidade escolhida
    if (value || text.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/cidades?q=${encodeURIComponent(text)}`, { signal: controller.signal });
        if (res.ok) {
          setItems(await res.json());
          setHighlight(0);
        }
      } catch {
        // digitação rápida cancela a busca anterior
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [text, value]);

  function pick(m: OriginValue) {
    onChange(m);
    setText(`${m.name} - ${m.uf}`);
    setOpen(false);
  }

  return (
    <div className="relative flex-[1.3]">
      <label className={cn("block rounded-full px-6 py-3 transition-colors hover:bg-sand-100", invalid && "ring-2 ring-red-300")}>
        <span className="flex items-center gap-1 text-xs font-semibold">
          <MapPin className="h-3 w-3" /> {s.origin}
        </span>
        <span className="flex items-center gap-1">
          <input
            ref={inputRef}
            role="combobox"
            aria-expanded={open && items.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-invalid={invalid || undefined}
            aria-activedescendant={open && items[highlight] ? `${listId}-${items[highlight].ibge}` : undefined}
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              if (value) onChange(null); // editar a cidade desfaz a seleção anterior
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={(e) => {
              if (!open || items.length === 0) return;
              if (e.key === "ArrowDown") {
                e.preventDefault();
                setHighlight((h) => (h + 1) % items.length);
              } else if (e.key === "ArrowUp") {
                e.preventDefault();
                setHighlight((h) => (h - 1 + items.length) % items.length);
              } else if (e.key === "Enter") {
                e.preventDefault();
                pick(items[highlight]);
              } else if (e.key === "Escape") {
                setOpen(false);
              }
            }}
            placeholder={s.originPlaceholder}
            autoComplete="off"
            enterKeyHint="search"
            className="w-full min-w-0 bg-transparent text-sm text-ink placeholder:text-muted focus:outline-none"
          />
          {text && (
            <button
              type="button"
              aria-label={s.originClear}
              onClick={() => {
                setText("");
                onChange(null);
                inputRef.current?.focus();
              }}
              className="rounded-full p-0.5 text-muted hover:bg-sand-200 hover:text-ink"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </span>
      </label>
      {open && !value && text.trim().length >= 2 && (
        <ul id={listId} role="listbox" className="absolute left-0 right-0 z-40 mt-2 max-h-72 overflow-y-auto rounded-2xl border border-line bg-white py-2 shadow-2xl lg:min-w-80">
          {items.length === 0 && !loading && <li className="px-4 py-3 text-sm text-muted">{s.originNone}</li>}
          {items.map((m, i) => (
            <li
              key={m.ibge}
              id={`${listId}-${m.ibge}`}
              role="option"
              aria-selected={i === highlight}
              onMouseDown={(e) => {
                e.preventDefault();
                pick(m);
              }}
              onMouseEnter={() => setHighlight(i)}
              className={cn("flex cursor-pointer items-center justify-between gap-3 px-4 py-2.5 text-sm", i === highlight && "bg-sand-100")}
            >
              <span className="flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0 text-muted" />
                {m.name}
              </span>
              <span className="shrink-0 rounded-md bg-forest-50 px-1.5 py-0.5 text-xs font-semibold text-forest-800">{m.uf}</span>
            </li>
          ))}
          <li className="px-4 pt-1 text-[11px] text-muted">{s.originHint}</li>
        </ul>
      )}
    </div>
  );
}

export function Counter({ value, onChange, min, max }: { value: number; onChange: (n: number) => void; min: number; max: number }) {
  const { t } = useI18n();
  const btn = "flex h-8 w-8 items-center justify-center rounded-full border border-line text-ink transition-colors hover:border-ink disabled:opacity-30 disabled:hover:border-line";
  return (
    <div className="flex items-center gap-3">
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label={t.search.decrease}>
        <Minus className="h-3.5 w-3.5" />
      </button>
      <span className="w-5 text-center text-sm font-medium tabular-nums" aria-live="polite">
        {value}
      </span>
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label={t.search.increase}>
        <Plus className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}
