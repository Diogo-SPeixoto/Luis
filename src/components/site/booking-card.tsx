"use client";

import Link from "next/link";
import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { DayPicker, type DateRange } from "react-day-picker";
import { ptBR } from "react-day-picker/locale";
import { CheckCircle2, ChevronDown, MapPin, Sparkles, Star } from "lucide-react";
import { createBooking, type BookingState } from "@/actions/bookings";
import { computeQuote, creditEligibility } from "@/lib/club";
import type { ClubContext } from "@/lib/club-server";
import { fromISODate, localNights, shortLocal, toISODate } from "@/lib/dates";
import { brl, cn, plural } from "@/lib/format";
import { Counter } from "./search-bar";

type Extra = { id: string; title: string; price: number; perPerson: boolean; note: string };

export type BookingCardProps = {
  property: { id: string; pricePerNight: number; cleaningFee: number; maxGuests: number };
  rating: number | null;
  reviewCount: number;
  experiences: Extra[];
  kits: Extra[];
  booked: { from: string; to: string }[];
  initial: { checkIn?: string; checkOut?: string; guests?: number };
  loggedIn: boolean;
  origin: string | null;
  originOptions: string[];
  club: ClubContext | null;
};

export function BookingCard({
  property,
  rating,
  reviewCount,
  experiences,
  kits,
  booked,
  initial,
  loggedIn,
  origin: initialOrigin,
  originOptions,
  club,
}: BookingCardProps) {
  const pathname = usePathname();
  const [state, formAction, pending] = useActionState<BookingState, FormData>(createBooking, undefined);
  const [range, setRange] = useState<DateRange | undefined>(() => {
    const from = fromISODate(initial.checkIn);
    const to = fromISODate(initial.checkOut);
    return from ? { from, to } : undefined;
  });
  const [guests, setGuests] = useState(Math.min(initial.guests ?? 2, property.maxGuests));
  const [selectedExp, setSelectedExp] = useState<string[]>([]);
  const [selectedKits, setSelectedKits] = useState<string[]>([]);
  const [origin, setOrigin] = useState(initialOrigin ?? "");
  const [wantsCredit, setWantsCredit] = useState(true);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const calRef = useRef<HTMLDivElement>(null);
  const [today] = useState(() => {
    const d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  });

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (calRef.current && !calRef.current.contains(e.target as Node)) setCalendarOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  // Noites já reservadas (a saída fica livre para nova entrada)
  const disabled = useMemo(
    () => [
      { before: today },
      ...booked.map((b) => {
        const from = fromISODate(b.from)!;
        const to = fromISODate(b.to)!;
        to.setDate(to.getDate() - 1);
        return { from, to };
      }),
    ],
    [booked, today],
  );

  const nights = localNights(range?.from, range?.to);
  const checkInIso = range?.from ? toISODate(range.from) : "";

  // Crédito do clube: a regra é a mesma que o servidor confere
  const eligibility =
    club && club.rules.creditsPerYear > 0 && nights > 0
      ? creditEligibility({
          plan: club.rules,
          property,
          checkIn: checkInIso,
          nights,
          guests,
          credits: club.credits,
          visitedPropertyIds: club.visitedPropertyIds,
          eligiblePropertyIds: club.eligiblePropertyIds,
        })
      : null;
  const usingCredit = !!eligibility?.ok && wantsCredit;

  const chosenExp = experiences.filter((e) => selectedExp.includes(e.id));
  const chosenKits = kits.filter((k) => selectedKits.includes(k.id));
  const quote = computeQuote({
    pricePerNight: property.pricePerNight,
    cleaningFee: property.cleaningFee,
    nights,
    guests,
    experiences: chosenExp,
    kits: chosenKits,
    member: club?.rules ?? null,
    clubNights: usingCredit && eligibility?.ok ? eligibility.coveredNights : 0,
  });

  const toggle = (list: string[], set: (v: string[]) => void, id: string) =>
    set(list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

  if (state?.bookingId) {
    return (
      <div className="rounded-2xl border border-line p-6 shadow-[0_6px_24px_rgba(0,0,0,0.08)]">
        <CheckCircle2 className="h-10 w-10 text-forest-600" strokeWidth={1.6} />
        <h3 className="mt-4 text-xl font-semibold">{state.club ? "Escapada pedida!" : "Pedido enviado!"}</h3>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          O anfitrião vai responder em breve. Você acompanha o status em “Minhas viagens”.{" "}
          {state.club ? "Seu crédito do clube fica reservado para esta viagem." : "Nenhum valor foi cobrado."}
        </p>
        <Link href="/minhas-viagens" className="mt-5 flex h-12 items-center justify-center rounded-xl bg-forest-700 font-semibold text-white hover:bg-forest-800">
          Ver minhas viagens
        </Link>
      </div>
    );
  }

  return (
    <form action={formAction} className="rounded-2xl border border-line p-6 shadow-[0_6px_24px_rgba(0,0,0,0.08)]">
      <input type="hidden" name="propertyId" value={property.id} />
      <input type="hidden" name="checkIn" value={checkInIso} />
      <input type="hidden" name="checkOut" value={range?.to ? toISODate(range.to) : ""} />
      <input type="hidden" name="guests" value={guests} />
      <input type="hidden" name="useCredit" value={usingCredit ? "1" : "0"} />
      {selectedExp.map((id) => (
        <input key={id} type="hidden" name="experienceIds" value={id} />
      ))}
      {selectedKits.map((id) => (
        <input key={id} type="hidden" name="kitIds" value={id} />
      ))}

      <div className="flex items-baseline justify-between">
        <p>
          <span className="text-2xl font-semibold">{brl(property.pricePerNight)}</span> <span className="text-muted">noite</span>
        </p>
        {rating && (
          <span className="flex items-center gap-1 text-sm">
            <Star className="h-3.5 w-3.5 fill-ink" /> {rating.toFixed(2).replace(".", ",")}
            <span className="text-muted">· {plural(reviewCount, "avaliação", "avaliações")}</span>
          </span>
        )}
      </div>
      {club && (
        <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-800">
          <Sparkles className="h-3.5 w-3.5" /> Membro {club.planName}
        </p>
      )}

      <div className="relative mt-5" ref={calRef}>
        <div className="overflow-hidden rounded-xl border border-ink/40">
          <button type="button" onClick={() => setCalendarOpen((o) => !o)} className="grid w-full grid-cols-2 text-left">
            <span className="border-r border-ink/40 px-3 py-2.5">
              <span className="block text-[10px] font-bold uppercase">Chegada</span>
              <span className={cn("text-sm", !range?.from && "text-muted")}>{range?.from ? shortLocal(range.from) : "Adicionar"}</span>
            </span>
            <span className="px-3 py-2.5">
              <span className="block text-[10px] font-bold uppercase">Saída</span>
              <span className={cn("text-sm", !range?.to && "text-muted")}>{range?.to ? shortLocal(range.to) : "Adicionar"}</span>
            </span>
          </button>
          <div className="flex items-center justify-between border-t border-ink/40 px-3 py-2">
            <span>
              <span className="block text-[10px] font-bold uppercase">Hóspedes</span>
              <span className="text-sm">{plural(guests, "pessoa", "pessoas")}</span>
            </span>
            <Counter value={guests} onChange={setGuests} min={1} max={property.maxGuests} />
          </div>
          <label className="block border-t border-ink/40 px-3 py-2">
            <span className="flex items-center gap-1 text-[10px] font-bold uppercase">
              <MapPin className="h-3 w-3" /> Saindo de
            </span>
            <input
              name="origin"
              value={origin}
              onChange={(e) => setOrigin(e.target.value)}
              list="origin-cities"
              placeholder="Sua cidade (ex.: Belo Horizonte - MG)"
              autoComplete="address-level2"
              required
              className="w-full bg-transparent text-sm placeholder:text-muted focus:outline-none"
            />
            <datalist id="origin-cities">
              {originOptions.map((o) => (
                <option key={o} value={o} />
              ))}
            </datalist>
          </label>
        </div>
        {calendarOpen && (
          <div className="absolute right-0 z-30 mt-2 rounded-2xl border border-line bg-white p-3 shadow-2xl">
            <DayPicker
              mode="range"
              locale={ptBR}
              selected={range}
              onSelect={(r) => {
                setRange(r);
                if (r?.from && r?.to && r.from.getTime() !== r.to.getTime()) setCalendarOpen(false);
              }}
              disabled={disabled}
              excludeDisabled
              min={1}
            />
            <div className="flex justify-end px-2 pb-1">
              <button type="button" onClick={() => setRange(undefined)} className="text-sm font-semibold underline">
                Limpar datas
              </button>
            </div>
          </div>
        )}
      </div>

      {eligibility && (
        <div className={cn("mt-4 rounded-xl px-4 py-3 text-sm", eligibility.ok ? "bg-forest-50 ring-1 ring-forest-100" : "bg-sand-50 ring-1 ring-line")}>
          {eligibility.ok ? (
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" checked={wantsCredit} onChange={(e) => setWantsCredit(e.target.checked)} className="mt-0.5 h-4 w-4 accent-forest-700" />
              <span>
                <span className="font-semibold text-forest-800">Usar 1 escapada do clube</span>
                <span className="block text-xs text-ink/70">
                  {plural(eligibility.coveredNights, "noite", "noites")} + limpeza inclusas · crédito do mês {eligibility.credit.month}
                </span>
              </span>
            </label>
          ) : (
            <p className="text-ink/75">
              <span className="font-semibold">Escapada do clube indisponível:</span> {eligibility.reason}
            </p>
          )}
        </div>
      )}

      {(experiences.length > 0 || kits.length > 0) && (
        <details className="group mt-4 rounded-xl border border-line" open={selectedExp.length + selectedKits.length > 0 || undefined}>
          <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-semibold">
            Adicionar experiências
            <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" />
          </summary>
          <div className="max-h-72 space-y-1 overflow-y-auto border-t border-line px-2 py-2">
            {kits.map((k) => (
              <ExtraRow key={k.id} extra={k} checked={selectedKits.includes(k.id)} onToggle={() => toggle(selectedKits, setSelectedKits, k.id)} badge="Kit" />
            ))}
            {experiences.map((e) => (
              <ExtraRow key={e.id} extra={e} checked={selectedExp.includes(e.id)} onToggle={() => toggle(selectedExp, setSelectedExp, e.id)} />
            ))}
          </div>
        </details>
      )}

      <textarea
        name="message"
        placeholder="Conte um pouco sobre a sua família e a viagem (opcional)"
        className="mt-4 min-h-20 w-full rounded-xl border border-line px-4 py-3 text-sm placeholder:text-muted/80 focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-100"
      />

      {state?.error && (
        <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {state.error}{" "}
          {state.needsLogin && (
            <Link href={`/entrar?next=${encodeURIComponent(pathname)}`} className="font-semibold underline">
              Entrar
            </Link>
          )}
        </p>
      )}

      <button
        type="submit"
        disabled={pending || nights < 1}
        className="mt-4 h-12 w-full rounded-xl bg-clay-500 font-semibold text-white transition-colors hover:bg-clay-600 disabled:cursor-not-allowed disabled:bg-clay-400/60"
      >
        {pending ? "Enviando…" : nights < 1 ? "Escolha as datas" : usingCredit ? "Pedir escapada" : "Pedir reserva"}
      </button>
      <p className="mt-2 text-center text-xs text-muted">
        {loggedIn ? "Você ainda não será cobrado." : "Você vai precisar entrar na sua conta. Nada é cobrado agora."}
      </p>

      {nights > 0 && (
        <dl className="mt-5 space-y-2.5 text-sm">
          {quote.clubNights > 0 && (
            <div className="flex justify-between text-forest-800">
              <dt>Escapada do clube ({plural(quote.clubNights, "noite", "noites")} + limpeza)</dt>
              <dd>
                <s className="mr-1.5 text-muted">{brl(quote.clubValue)}</s>Incluso
              </dd>
            </div>
          )}
          {quote.paidNights > 0 && <Row label={`${brl(property.pricePerNight)} x ${plural(quote.paidNights, "noite", "noites")}`} value={brl(quote.lodging)} />}
          {quote.lodgingDiscount > 0 && <Row label={`Desconto de membro (${club?.rules.lodgingDiscount}%)`} value={`− ${brl(quote.lodgingDiscount)}`} />}
          {quote.cleaning > 0 && <Row label="Taxa de limpeza" value={brl(quote.cleaning)} />}
          {quote.experiences > 0 && <Row label={`Experiências (${plural(guests, "pessoa", "pessoas")})`} value={brl(quote.experiences)} />}
          {quote.kits > 0 && <Row label="Kits" value={brl(quote.kits)} />}
          {quote.extrasDiscount > 0 && <Row label={`Desconto em experiências (${club?.rules.experienceDiscount}%)`} value={`− ${brl(quote.extrasDiscount)}`} />}
          <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
            <dt>Total</dt>
            <dd>{brl(quote.total)}</dd>
          </div>
        </dl>
      )}

      {!club && (
        <Link href="/clube" className="mt-5 block rounded-xl bg-sand-50 px-4 py-3 text-xs leading-relaxed text-ink/75 hover:bg-sand-100">
          <span className="font-semibold text-ink">Viaja sempre para cá?</span> No Clube Natura você tem uma escapada por mês numa casa diferente.{" "}
          <span className="font-semibold underline">Conhecer</span>
        </Link>
      )}
    </form>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between text-ink/80">
      <dt className="underline decoration-line underline-offset-4">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}

function ExtraRow({ extra, checked, onToggle, badge }: { extra: Extra; checked: boolean; onToggle: () => void; badge?: string }) {
  return (
    <label className={cn("flex cursor-pointer items-start gap-3 rounded-lg px-2 py-2 hover:bg-sand-50", checked && "bg-forest-50 hover:bg-forest-50")}>
      <input type="checkbox" checked={checked} onChange={onToggle} className="mt-1 h-4 w-4 accent-forest-700" />
      <span className="flex-1">
        <span className="flex items-center gap-1.5 text-sm font-medium">
          {badge && <span className="rounded bg-clay-50 px-1.5 text-[10px] font-bold uppercase text-clay-700">{badge}</span>}
          {extra.title}
        </span>
        <span className="block text-xs text-muted">{extra.note}</span>
      </span>
      <span className="text-sm font-medium">
        {brl(extra.price)}
        {extra.perPerson && <span className="block text-right text-[10px] font-normal text-muted">/pessoa</span>}
      </span>
    </label>
  );
}
