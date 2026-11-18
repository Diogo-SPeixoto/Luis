"use client";

import { useState } from "react";
import { Bath, Minus, Plus, Trash2 } from "lucide-react";
import { BED_TYPES, type Room } from "@/lib/constants";
import { describeBeds, roomTotals } from "@/lib/rooms";
import { cn, plural } from "@/lib/format";

/** Composição dos quartos: camas por tipo e se é suíte. Gera o campo oculto "rooms" (JSON). */
export function RoomsEditor({ initial }: { initial: Room[] }) {
  const [rooms, setRooms] = useState<Room[]>(initial.length ? initial : [{ name: "Quarto 1", suite: false, beds: { casal: 1 } }]);
  const totals = roomTotals(rooms);

  const update = (i: number, patch: Partial<Room>) => setRooms((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));
  const setBeds = (i: number, key: (typeof BED_TYPES)[number]["key"], n: number) =>
    setRooms((prev) => prev.map((r, j) => (j === i ? { ...r, beds: { ...r.beds, [key]: Math.max(0, Math.min(10, n)) } } : r)));

  return (
    <div>
      <input type="hidden" name="rooms" value={JSON.stringify(rooms)} />
      <ul className="grid gap-4 lg:grid-cols-2">
        {rooms.map((room, i) => (
          <li key={i} className={cn("rounded-xl border p-4", room.suite ? "border-forest-200 bg-forest-50/40" : "border-line")}>
            <div className="flex items-center gap-2">
              <input
                value={room.name}
                onChange={(e) => update(i, { name: e.target.value })}
                aria-label="Nome do quarto"
                className="h-10 flex-1 rounded-lg border border-line bg-white px-3 text-sm font-semibold focus:border-forest-600 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setRooms((prev) => prev.filter((_, j) => j !== i))}
                disabled={rooms.length === 1}
                aria-label={`Remover ${room.name}`}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-muted hover:bg-red-50 hover:text-red-700 disabled:opacity-30"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-3 space-y-2">
              {BED_TYPES.map((b) => {
                const n = room.beds[b.key] ?? 0;
                return (
                  <div key={b.key} className="flex items-center justify-between text-sm">
                    <span className={cn(n === 0 && "text-muted")}>{b.label}</span>
                    <span className="flex items-center gap-2">
                      <StepButton label={`Menos ${b.label}`} onClick={() => setBeds(i, b.key, n - 1)} disabled={n === 0}>
                        <Minus className="h-3.5 w-3.5" />
                      </StepButton>
                      <span className="w-5 text-center font-semibold tabular-nums">{n}</span>
                      <StepButton label={`Mais ${b.label}`} onClick={() => setBeds(i, b.key, n + 1)}>
                        <Plus className="h-3.5 w-3.5" />
                      </StepButton>
                    </span>
                  </div>
                );
              })}
            </div>
            <label className="mt-3 flex cursor-pointer items-center gap-2 border-t border-line pt-3 text-sm font-medium">
              <input type="checkbox" checked={room.suite} onChange={(e) => update(i, { suite: e.target.checked })} className="h-4 w-4 accent-forest-700" />
              <Bath className="h-4 w-4 text-forest-600" /> É suíte (banheiro no quarto)
            </label>
            <p className="mt-2 text-xs text-muted">{describeBeds(room)}</p>
          </li>
        ))}
      </ul>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setRooms((prev) => [...prev, { name: `Quarto ${prev.length + 1}`, suite: false, beds: { casal: 1 } }])}
          className="inline-flex h-10 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold hover:border-ink"
        >
          <Plus className="h-4 w-4" /> Adicionar quarto
        </button>
        <p className="text-sm text-muted">
          {plural(totals.bedrooms, "quarto", "quartos")} · {plural(totals.beds, "cama", "camas")} · {plural(totals.suites, "suíte", "suítes")} · dorme{" "}
          {plural(totals.sleeps, "pessoa", "pessoas")}
        </p>
      </div>
    </div>
  );
}

function StepButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 items-center justify-center rounded-full border border-line hover:border-ink disabled:opacity-30"
    >
      {children}
    </button>
  );
}
