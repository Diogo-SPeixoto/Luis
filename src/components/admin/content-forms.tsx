"use client";

import { useActionState, useState } from "react";
import { saveExperience, saveKit } from "@/actions/content";
import type { FormState } from "@/actions/properties";
import { CONTENT_STATUSES, DIFFICULTIES, DIFFICULTY_LABEL, PROPERTY_STATUS_LABEL } from "@/lib/constants";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ImageUploader, VideoField } from "./media-uploader";

const toItems = (cover: string | undefined, gallery: string[] | undefined) =>
  [cover, ...(gallery ?? [])].filter((u): u is string => !!u).map((url) => ({ url, caption: null }));

type Option = { id: string; name: string };

function SaveBar({ state, pending, isNew, label }: { state: FormState; pending: boolean; isNew: boolean; label: string }) {
  return (
    <div className="flex items-center justify-end gap-4">
      {state?.error && <p className="mr-auto text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="mr-auto text-sm text-forest-700">Alterações salvas.</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Salvando…" : isNew ? `Cadastrar ${label}` : "Salvar alterações"}
      </Button>
    </div>
  );
}

function StatusSelect({ value }: { value?: string }) {
  return (
    <Select name="status" defaultValue={value ?? "PUBLICADO"}>
      {CONTENT_STATUSES.map((s) => (
        <option key={s} value={s}>
          {PROPERTY_STATUS_LABEL[s]}
        </option>
      ))}
    </Select>
  );
}

export type ExperienceValues = {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  status: string;
  cityId: string;
  summary: string;
  description: string;
  durationHours: number;
  pricePerPerson: number;
  difficulty: string;
  minAge: number;
  includes: string[];
  meetingPoint: string | null;
  partnerName: string | null;
  imageUrl: string;
  gallery: string[];
  videoUrl: string | null;
};

export function ExperienceForm({
  experience: e,
  cities,
  categories,
}: {
  experience?: ExperienceValues;
  cities: Option[];
  categories: Option[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveExperience.bind(null, e?.id ?? null), undefined);
  return (
    <form action={action} className="space-y-6">
      <Card className="space-y-5 p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Nome">
            <Input name="title" defaultValue={e?.title} required />
          </Field>
          <Field label="Endereço da página" hint="Vazio = gerado a partir do nome">
            <Input name="slug" defaultValue={e?.slug} />
          </Field>
          <Field label="Categoria" hint="Novas categorias (mergulho, rapel…) são criadas em Categorias">
            <Select name="categoryId" defaultValue={e?.categoryId ?? categories[0]?.id}>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Situação">
            <StatusSelect value={e?.status} />
          </Field>
          <Field label="Cidade">
            <Select name="cityId" defaultValue={e?.cityId ?? cities[0]?.id}>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Parceiro local">
            <Input name="partnerName" defaultValue={e?.partnerName ?? ""} />
          </Field>
        </div>
        <Field label="Resumo">
          <Textarea name="summary" defaultValue={e?.summary} className="min-h-20" required />
        </Field>
        <Field label="Descrição">
          <Textarea name="description" defaultValue={e?.description} className="min-h-32" required />
        </Field>
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
          <Field label="Duração (horas)">
            <Input name="durationHours" type="number" step="0.5" min={0.5} defaultValue={e?.durationHours ?? 3} />
          </Field>
          <Field label="Preço/pessoa (R$)">
            <Input name="pricePerPerson" type="number" min={0} defaultValue={e?.pricePerPerson ?? 100} />
          </Field>
          <Field label="Nível">
            <Select name="difficulty" defaultValue={e?.difficulty ?? "LEVE"}>
              {DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {DIFFICULTY_LABEL[d]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Idade mínima">
            <Input name="minAge" type="number" min={0} defaultValue={e?.minAge ?? 0} />
          </Field>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="O que está incluído" hint="Um item por linha">
            <Textarea name="includes" defaultValue={e?.includes.join("\n")} className="min-h-28" />
          </Field>
          <Field label="Ponto de encontro">
            <Input name="meetingPoint" defaultValue={e?.meetingPoint ?? ""} />
          </Field>
        </div>
      </Card>
      <Card className="space-y-5 p-6">
        <h2 className="font-semibold">Fotos e vídeo</h2>
        <ImageUploader name="images" initial={toItems(e?.imageUrl, e?.gallery)} max={12} captions={false} />
        <div className="space-y-1.5">
          <span className="text-sm font-medium">Vídeo da experiência</span>
          <p className="text-xs text-muted">O hóspede assiste direto na página da experiência.</p>
          <VideoField name="videoUrl" initial={e?.videoUrl} />
        </div>
      </Card>
      <SaveBar state={state} pending={pending} isNew={!e} label="experiência" />
    </form>
  );
}

export type KitValues = {
  id: string;
  title: string;
  slug: string;
  status: string;
  cityId: string;
  propertyId: string | null;
  summary: string;
  description: string;
  days: number;
  price: number;
  maxPeople: number;
  imageUrl: string;
  gallery: string[];
  items: { experienceId: string; day: number }[];
};

export function KitForm({
  kit: k,
  cities,
  properties,
  experiences,
}: {
  kit?: KitValues;
  cities: Option[];
  properties: Option[];
  experiences: { id: string; title: string; pricePerPerson: number }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveKit.bind(null, k?.id ?? null), undefined);
  const [days, setDays] = useState(k?.days ?? 2);
  const itemDay = (id: string) => k?.items.find((i) => i.experienceId === id)?.day;

  return (
    <form action={action} className="space-y-6">
      <Card className="space-y-5 p-6">
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Nome do kit">
            <Input name="title" defaultValue={k?.title} required />
          </Field>
          <Field label="Endereço da página" hint="Vazio = gerado a partir do nome">
            <Input name="slug" defaultValue={k?.slug} />
          </Field>
          <Field label="Cidade">
            <Select name="cityId" defaultValue={k?.cityId ?? cities[0]?.id}>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Hospedagem vinculada" hint="Opcional: kit exclusivo de uma hospedagem">
            <Select name="propertyId" defaultValue={k?.propertyId ?? ""}>
              <option value="">Qualquer hospedagem</option>
              {properties.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Resumo">
          <Textarea name="summary" defaultValue={k?.summary} className="min-h-20" required />
        </Field>
        <Field label="Descrição do roteiro">
          <Textarea name="description" defaultValue={k?.description} className="min-h-28" required />
        </Field>
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
          <Field label="Dias">
            <Input name="days" type="number" min={1} max={10} value={days} onChange={(e) => setDays(Math.max(1, Number(e.target.value) || 1))} />
          </Field>
          <Field label="Preço do pacote (R$)">
            <Input name="price" type="number" min={0} defaultValue={k?.price ?? 900} />
          </Field>
          <Field label="Até quantas pessoas">
            <Input name="maxPeople" type="number" min={1} defaultValue={k?.maxPeople ?? 4} />
          </Field>
          <Field label="Situação">
            <StatusSelect value={k?.status} />
          </Field>
        </div>
      </Card>
      <Card className="space-y-4 p-6">
        <h2 className="font-semibold">Fotos do kit</h2>
        <ImageUploader name="images" initial={toItems(k?.imageUrl, k?.gallery)} max={12} captions={false} />
      </Card>

      <Card className="p-6">
        <h2 className="font-semibold">Experiências do kit</h2>
        <p className="mt-1 text-sm text-muted">Marque as experiências e escolha em qual dia do roteiro cada uma acontece.</p>
        <ul className="mt-4 divide-y divide-line">
          {experiences.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-4 py-3">
              <label className="flex cursor-pointer items-center gap-3 text-sm">
                <input type="checkbox" name={`item_${e.id}`} defaultChecked={itemDay(e.id) !== undefined} className="h-4 w-4 accent-forest-700" />
                {e.title}
              </label>
              <Select name={`day_${e.id}`} defaultValue={String(itemDay(e.id) ?? 1)} className="h-9 w-28">
                {Array.from({ length: days }).map((_, i) => (
                  <option key={i} value={i + 1}>
                    Dia {i + 1}
                  </option>
                ))}
              </Select>
            </li>
          ))}
        </ul>
      </Card>
      <SaveBar state={state} pending={pending} isNew={!k} label="kit" />
    </form>
  );
}
