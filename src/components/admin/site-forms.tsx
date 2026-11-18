"use client";

import { useActionState, useEffect, useRef } from "react";
import { saveBanner, saveCategory, saveHomeTexts } from "@/actions/site";
import type { FormState } from "@/actions/properties";
import { CATEGORY_ICONS } from "@/lib/icons";
import { Button, Field, Input, Select, Textarea } from "@/components/ui";
import { ImageUploader } from "./media-uploader";

function Status({ state, okText = "Salvo." }: { state: FormState; okText?: string }) {
  if (state?.error) return <p className="text-sm text-red-700">{state.error}</p>;
  if (state?.ok) return <p className="text-sm text-forest-700">{okText}</p>;
  return null;
}

// ---------- Categorias ----------

export function CategoryForm({
  kind,
  category,
}: {
  kind: "HOSPEDAGEM" | "EXPERIENCIA";
  category?: { id: string; name: string; plural: string | null; icon: string };
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveCategory.bind(null, category?.id ?? null), undefined);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && !category) formRef.current?.reset();
  }, [state, category]);

  return (
    <form ref={formRef} action={action} className="space-y-3">
      <input type="hidden" name="kind" value={kind} />
      <div className="grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
        <Input name="name" defaultValue={category?.name} placeholder={kind === "HOSPEDAGEM" ? "Ex.: Motorhome" : "Ex.: Mergulho"} required aria-label="Nome" />
        {kind === "HOSPEDAGEM" ? (
          <Input name="plural" defaultValue={category?.plural ?? ""} placeholder="Plural (ex.: Motorhomes)" aria-label="Plural" />
        ) : (
          <input type="hidden" name="plural" value="" />
        )}
        <Select name="icon" defaultValue={category?.icon ?? (kind === "HOSPEDAGEM" ? "home" : "compass")} aria-label="Ícone" className={kind === "EXPERIENCIA" ? "sm:col-span-1" : ""}>
          {Object.entries(CATEGORY_ICONS).map(([key, { label }]) => (
            <option key={key} value={key}>
              Ícone: {label}
            </option>
          ))}
        </Select>
      </div>
      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Salvando…" : category ? "Salvar" : "Adicionar categoria"}
        </Button>
        <Status state={state} okText={category ? "Salvo." : "Categoria criada."} />
      </div>
    </form>
  );
}

// ---------- Banners ----------

export type BannerValues = {
  id: string;
  placement: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaHref: string | null;
  active: boolean;
};

export function BannerForm({ banner, placement }: { banner?: BannerValues; placement?: "HERO" | "FAIXA" }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveBanner.bind(null, banner?.id ?? null), undefined);
  const b = banner;
  return (
    <form action={action} className="space-y-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Onde aparece">
          <Select name="placement" defaultValue={b?.placement ?? placement ?? "HERO"}>
            <option value="HERO">Carrossel do topo</option>
            <option value="FAIXA">Faixa no meio da página</option>
          </Select>
        </Field>
        <Field label="Chamada (texto pequeno acima do título)">
          <Input name="eyebrow" defaultValue={b?.eyebrow ?? ""} placeholder="Ex.: Novo · Clube Natura" />
        </Field>
      </div>
      <Field label="Título">
        <Input name="title" defaultValue={b?.title} required />
      </Field>
      <Field label="Texto">
        <Textarea name="subtitle" defaultValue={b?.subtitle ?? ""} className="min-h-20" />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Texto do botão (opcional)">
          <Input name="ctaLabel" defaultValue={b?.ctaLabel ?? ""} placeholder="Ex.: Conhecer o clube" />
        </Field>
        <Field label="Link do botão">
          <Input name="ctaHref" defaultValue={b?.ctaHref ?? ""} placeholder="/clube" />
        </Field>
      </div>
      <div className="space-y-1.5">
        <span className="text-sm font-medium">Foto do banner</span>
        <ImageUploader name="image" initial={b ? [{ url: b.imageUrl, caption: null }] : []} max={1} captions={false} label="Escolher foto" />
      </div>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="active" defaultChecked={b?.active ?? true} className="h-4 w-4 accent-forest-700" /> Visível no site
      </label>
      <div className="flex items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : b ? "Salvar banner" : "Criar banner"}
        </Button>
        <Status state={state} okText={b ? "Banner salvo." : "Banner criado."} />
      </div>
    </form>
  );
}

// ---------- Textos ----------

type TextField = { group: string; key: string; label: string; default: string; long?: boolean; image?: boolean };

export function HomeTextsForm({ fields, values }: { fields: readonly TextField[]; values: Record<string, string> }) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveHomeTexts, undefined);
  const groups = Array.from(new Set(fields.map((f) => f.group)));
  return (
    <form action={action} className="space-y-6">
      {groups.map((g) => (
        <fieldset key={g} className="space-y-4 rounded-2xl border border-line bg-white p-5">
          <legend className="px-1 text-sm font-semibold">{g}</legend>
          {fields
            .filter((f) => f.group === g)
            .map((f) =>
              f.image ? (
                <div key={f.key} className="space-y-1.5">
                  <span className="text-sm font-medium">{f.label}</span>
                  <ImageUploader name={f.key} initial={[{ url: values[f.key], caption: null }]} max={1} captions={false} label="Trocar foto" />
                </div>
              ) : (
                <Field key={f.key} label={f.label}>
                  {f.long ? (
                    <Textarea name={f.key} defaultValue={values[f.key]} className="min-h-20" />
                  ) : (
                    <Input name={f.key} defaultValue={values[f.key]} />
                  )}
                </Field>
              ),
            )}
        </fieldset>
      ))}
      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-4 border-t border-line bg-sand-50/95 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8">
        <div className="mr-auto">
          <Status state={state} okText="Textos salvos. Já estão no site." />
        </div>
        <p className="hidden text-xs text-muted sm:block">Deixe um campo vazio para voltar ao texto padrão.</p>
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : "Salvar textos"}
        </Button>
      </div>
    </form>
  );
}
