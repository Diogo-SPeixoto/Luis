"use client";

import { useActionState } from "react";
import type { AdminState } from "@/actions/community-admin";
import { saveCampaignAction, saveSettingsAction } from "@/actions/community-admin";
import { CATEGORY_LABEL, CAMPAIGN_STATUS_LABEL, CAMPAIGN_STATUSES, MEMBER_CATEGORIES } from "@/lib/community/constants";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { cn } from "@/lib/format";

type BoundAction = (prev: AdminState, formData: FormData) => Promise<AdminState>;

/** Formulário curto do admin (motivo, comprovante, valor…) com mensagem de erro/sucesso. */
export function InlineForm({
  action,
  children,
  submit,
  variant = "outline",
  confirm,
  className,
  okText = "Salvo.",
}: {
  action: BoundAction;
  children?: React.ReactNode;
  submit: string;
  variant?: "primary" | "accent" | "outline" | "danger";
  confirm?: string;
  className?: string;
  okText?: string;
}) {
  const [state, formAction, pending] = useActionState<AdminState, FormData>(action, undefined);
  return (
    <form
      action={formAction}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
      className={cn("flex flex-wrap items-end gap-2", className)}
    >
      {children}
      <Button type="submit" variant={variant} size="sm" disabled={pending}>
        {pending ? "Aguarde…" : submit}
      </Button>
      {state?.error && <p className="w-full text-xs text-red-600">{state.error}</p>}
      {state?.ok && <p className="w-full text-xs text-forest-700">{okText}</p>}
    </form>
  );
}

export type CampaignFormValues = {
  id: string;
  name: string;
  description: string;
  conditions: string;
  audience: string[];
  propertyIds: string[];
  bonusType: string;
  bonusValue: number;
  minEligibleAmount: number;
  startsAt: Date;
  endsAt: Date;
  bonusValidityDays: number;
  budget: number;
  perMemberCap: number;
  status: string;
};

const reais = (cents: number) => (cents ? (cents / 100).toFixed(2).replace(".", ",") : "");
const day = (d: Date) => d.toISOString().slice(0, 10);

export function CampaignForm({ campaign, properties }: { campaign?: CampaignFormValues; properties: { id: string; title: string }[] }) {
  const [state, action, pending] = useActionState<AdminState, FormData>(saveCampaignAction.bind(null, campaign?.id ?? null), undefined);
  const today = new Date();
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Nome da campanha">
          <Input name="name" defaultValue={campaign?.name} required placeholder="Ex.: Baixa temporada de março" />
        </Field>
        <Field label="Status">
          <Select name="status" defaultValue={campaign?.status ?? "ATIVA"}>
            {CAMPAIGN_STATUSES.map((s) => (
              <option key={s} value={s}>
                {CAMPAIGN_STATUS_LABEL[s]}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label="Descrição (aparece para os participantes)">
        <Textarea name="description" defaultValue={campaign?.description} required className="min-h-20" />
      </Field>
      <Field label="Condições para recebimento (regulamento da campanha)" hint="Ex.: válido para reservas indicadas com chegada até 30/04. Bônus não sacável.">
        <Textarea name="conditions" defaultValue={campaign?.conditions} className="min-h-20" />
      </Field>

      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Tipo de bônus">
          <Select name="bonusType" defaultValue={campaign?.bonusType ?? "PERCENT"}>
            <option value="PERCENT">Percentual do valor elegível</option>
            <option value="FIXED">Valor fixo por reserva</option>
          </Select>
        </Field>
        <Field label="Bônus (% ou R$)" hint="Ex.: 3 para 3%, ou 30,00 para R$ 30">
          <Input
            name="bonusValue"
            required
            inputMode="decimal"
            defaultValue={campaign ? (campaign.bonusType === "FIXED" ? reais(campaign.bonusValue) : String(campaign.bonusValue / 100).replace(".", ",")) : "3"}
          />
        </Field>
        <Field label="Validade do bônus (dias após a concessão)">
          <Input name="bonusValidityDays" type="number" min={1} max={3650} required defaultValue={campaign?.bonusValidityDays ?? 180} />
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Início da vigência">
          <Input name="startsAt" type="date" required defaultValue={day(campaign?.startsAt ?? today)} />
        </Field>
        <Field label="Fim da vigência">
          <Input name="endsAt" type="date" required defaultValue={campaign ? day(campaign.endsAt) : ""} />
        </Field>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <Field label="Orçamento total (R$)" hint="Vazio = sem limite">
          <Input name="budget" inputMode="decimal" defaultValue={reais(campaign?.budget ?? 0)} />
        </Field>
        <Field label="Limite por participante (R$)" hint="Vazio = sem limite">
          <Input name="perMemberCap" inputMode="decimal" defaultValue={reais(campaign?.perMemberCap ?? 0)} />
        </Field>
        <Field label="Valor elegível mínimo da reserva (R$)">
          <Input name="minEligibleAmount" inputMode="decimal" defaultValue={reais(campaign?.minEligibleAmount ?? 0)} />
        </Field>
      </div>

      <fieldset>
        <legend className="text-sm font-medium">Categorias participantes (nenhuma marcada = todas)</legend>
        <div className="mt-2 flex flex-wrap gap-4">
          {MEMBER_CATEGORIES.map((c) => (
            <label key={c} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="audience" value={c} defaultChecked={campaign?.audience.includes(c)} className="h-4 w-4 accent-forest-700" />
              {CATEGORY_LABEL[c]}
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="text-sm font-medium">Hospedagens elegíveis (nenhuma marcada = todas)</legend>
        <div className="mt-2 grid max-h-56 gap-2 overflow-y-auto rounded-xl border border-line p-3 sm:grid-cols-2">
          {properties.map((p) => (
            <label key={p.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="propertyIds" value={p.id} defaultChecked={campaign?.propertyIds.includes(p.id)} className="h-4 w-4 accent-forest-700" />
              {p.title}
            </label>
          ))}
        </div>
      </fieldset>

      <p className="rounded-xl bg-sand-50 px-4 py-3 text-xs text-muted">
        Bônus já concedidos não mudam ao editar a campanha: valor e vencimento de cada lote ficam registrados na concessão. Mudanças valem para novas
        concessões.
      </p>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : campaign ? "Salvar campanha" : "Criar campanha"}
      </Button>
    </form>
  );
}

export function SettingsForm({
  settings,
}: {
  settings: { rateBps: number; attributionDays: number; includeCleaning: boolean; includeExtras: boolean; minPayoutCents: number; autoAmbassador: boolean; programActive: boolean };
}) {
  const [state, action, pending] = useActionState<AdminState, FormData>(saveSettingsAction, undefined);
  const check = (name: string, label: string, checked: boolean, hint?: string) => (
    <label className="flex items-start gap-3 text-sm">
      <input type="checkbox" name={name} value="1" defaultChecked={checked} className="mt-0.5 h-4 w-4 accent-forest-700" />
      <span>
        {label}
        {hint && <span className="block text-xs text-muted">{hint}</span>}
      </span>
    </label>
  );
  return (
    <form action={action} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Comissão-base (%)">
          <Input name="rate" inputMode="decimal" required defaultValue={String(settings.rateBps / 100).replace(".", ",")} />
        </Field>
        <Field label="Janela de atribuição (dias)">
          <Input name="attributionDays" type="number" min={1} max={365} required defaultValue={settings.attributionDays} />
        </Field>
        <Field label="Saque mínimo via Pix (R$)" hint="0 = sem mínimo">
          <Input name="minPayout" inputMode="decimal" defaultValue={(settings.minPayoutCents / 100).toFixed(2).replace(".", ",")} />
        </Field>
      </div>
      <div className="space-y-3">
        {check("includeCleaning", "Taxa de limpeza entra no valor elegível", settings.includeCleaning)}
        {check("includeExtras", "Experiências e kits entram no valor elegível", settings.includeExtras)}
        {check("autoAmbassador", "Promover a Embaixador automaticamente após a primeira hospedagem concluída", settings.autoAmbassador)}
        {check("programActive", "Programa aberto (novas adesões e novos cliques)", settings.programActive, "Desmarque para pausar o programa sem afetar o que já foi conquistado.")}
      </div>
      <p className="rounded-xl bg-amber-50 px-4 py-3 text-xs text-amber-900 ring-1 ring-amber-100">
        Alterações valem apenas para comissões novas. Cada comissão já gerada guarda a taxa e a base do momento da reserva.
      </p>
      {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="rounded-lg bg-forest-50 px-3 py-2 text-sm text-forest-800">Configurações salvas.</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : "Salvar configurações"}
      </Button>
    </form>
  );
}
