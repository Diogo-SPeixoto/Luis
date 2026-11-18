"use client";

import { useActionState } from "react";
import { savePlan } from "@/actions/club";
import type { FormState } from "@/actions/properties";
import { Button, Field, Input, Textarea } from "@/components/ui";

export type PlanValues = {
  id: string;
  name: string;
  tagline: string;
  monthlyPrice: number;
  commitmentMonths: number;
  creditsPerYear: number;
  nightsPerCredit: number;
  creditValidityMonths: number;
  maxGuests: number;
  maxNightlyPrice: number;
  weekendsIncluded: boolean;
  lodgingDiscount: number;
  experienceDiscount: number;
  ownerPayoutRate: number;
  perks: string[];
  highlighted: boolean;
  active: boolean;
};

export function PlanForm({ plan: p }: { plan?: PlanValues }) {
  const [state, action, pending] = useActionState<FormState, FormData>(savePlan.bind(null, p?.id ?? null), undefined);
  const num = (name: keyof PlanValues, label: string, value: number, hint?: string) => (
    <Field label={label} hint={hint}>
      <Input name={name} type="number" min={0} defaultValue={value} />
    </Field>
  );
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome do plano">
          <Input name="name" defaultValue={p?.name} required />
        </Field>
        <Field label="Frase de apresentação">
          <Input name="tagline" defaultValue={p?.tagline} required />
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
        {num("monthlyPrice", "Mensalidade (R$)", p?.monthlyPrice ?? 590, "Vale para novos assinantes")}
        {num("commitmentMonths", "Fidelidade (meses)", p?.commitmentMonths ?? 12)}
        {num("creditsPerYear", "Escapadas no ciclo", p?.creditsPerYear ?? 12, "0 = só benefícios")}
        {num("nightsPerCredit", "Noites por escapada", p?.nightsPerCredit ?? 2)}
        {num("creditValidityMonths", "Validade do crédito (meses)", p?.creditValidityMonths ?? 1, "1 = só no mês; 2 = acumula 1 mês")}
        {num("maxGuests", "Pessoas por escapada", p?.maxGuests ?? 4)}
        {num("maxNightlyPrice", "Diária máx. das casas (R$)", p?.maxNightlyPrice ?? 0, "0 = todas as casas")}
        {num("ownerPayoutRate", "Repasse ao anfitrião (%)", p?.ownerPayoutRate ?? 60, "da diária, nas noites do clube")}
        {num("lodgingDiscount", "Desconto em noites pagas (%)", p?.lodgingDiscount ?? 10)}
        {num("experienceDiscount", "Desconto em experiências (%)", p?.experienceDiscount ?? 15)}
      </div>
      <Field label="Benefícios mostrados no site" hint="Um por linha">
        <Textarea name="perks" defaultValue={p?.perks.join("\n")} className="min-h-28" />
      </Field>
      <div className="flex flex-wrap gap-6 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" name="weekendsIncluded" defaultChecked={p?.weekendsIncluded} className="h-4 w-4 accent-forest-700" /> Inclui fins de semana
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="highlighted" defaultChecked={p?.highlighted} className="h-4 w-4 accent-forest-700" /> Destacar como “mais escolhido”
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" name="active" defaultChecked={p?.active ?? true} className="h-4 w-4 accent-forest-700" /> À venda no site
        </label>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : p ? "Salvar plano" : "Criar plano"}
        </Button>
        {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
        {state?.ok && <p className="text-sm text-forest-700">Plano salvo.</p>}
      </div>
    </form>
  );
}
