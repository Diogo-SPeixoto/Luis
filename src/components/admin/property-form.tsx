"use client";

import { useActionState } from "react";
import { saveProperty, type FormState } from "@/actions/properties";
import { AMENITIES, PROPERTY_STATUSES, PROPERTY_STATUS_LABEL, SUSTAINABILITY_PRACTICES, type Room } from "@/lib/constants";
import { Button, Card, Field, Input, Select, Textarea } from "@/components/ui";
import { ImageUploader, VideoField } from "./media-uploader";
import { RoomsEditor } from "./rooms-editor";

export type PropertyFormValues = {
  id: string;
  title: string;
  slug: string;
  typeId: string;
  status: string;
  cityId: string;
  ownerId: string | null;
  summary: string;
  story: string;
  hostStory: string | null;
  maxGuests: number;
  bathrooms: number;
  pricePerNight: number;
  cleaningFee: number;
  neighborhood: string | null;
  driveTip: string | null;
  latitude: number | null;
  longitude: number | null;
  videoUrl: string | null;
  instagramUrl: string | null;
  petFriendly: boolean;
  kidFriendly: boolean;
  featured: boolean;
  amenities: string[];
  sustainability: string[];
  images: { url: string; caption: string | null }[];
  rooms: Room[];
};

export function PropertyForm({
  property,
  cities,
  owners,
  types,
}: {
  property?: PropertyFormValues;
  cities: { id: string; name: string }[];
  owners: { id: string; name: string }[];
  types: { id: string; name: string }[];
}) {
  const [state, action, pending] = useActionState<FormState, FormData>(saveProperty.bind(null, property?.id ?? null), undefined);
  const p = property;

  return (
    <form action={action} className="space-y-6">
      <Card className="space-y-5 p-6">
        <h2 className="font-semibold">Informações principais</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Nome da hospedagem">
            <Input name="title" defaultValue={p?.title} required />
          </Field>
          <Field label="Endereço da página" hint="Deixe vazio para gerar a partir do nome">
            <Input name="slug" defaultValue={p?.slug} placeholder="casa-do-rio" />
          </Field>
          <Field label="Tipo" hint="Novos tipos (chalé, motorhome…) são criados em Categorias">
            <Select name="typeId" defaultValue={p?.typeId ?? types[0]?.id}>
              {types.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Etapa">
            <Select name="status" defaultValue={p?.status ?? "RASCUNHO"}>
              {PROPERTY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {PROPERTY_STATUS_LABEL[s]}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Cidade">
            <Select name="cityId" defaultValue={p?.cityId ?? cities[0]?.id}>
              {cities.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Proprietário">
            <Select name="ownerId" defaultValue={p?.ownerId ?? ""}>
              <option value="">Sem proprietário</option>
              {owners.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Resumo" hint="Uma ou duas frases que aparecem no topo da página">
          <Textarea name="summary" defaultValue={p?.summary} className="min-h-20" required />
        </Field>
        <Field label="Por trás da casa" hint="A história humanizada levantada na visita de curadoria">
          <Textarea name="story" defaultValue={p?.story} className="min-h-36" required />
        </Field>
        <Field label="Quem recebe" hint="Opcional: como é o anfitrião, o que ele faz pelos hóspedes">
          <Textarea name="hostStory" defaultValue={p?.hostStory ?? ""} className="min-h-20" />
        </Field>
      </Card>

      <Card className="space-y-5 p-6">
        <div>
          <h2 className="font-semibold">Quartos e camas</h2>
          <p className="mt-1 text-sm text-muted">Monte cada quarto com as camas e marque quais são suítes. Isso aparece na página da hospedagem.</p>
        </div>
        <RoomsEditor initial={p?.rooms ?? []} />
      </Card>

      <Card className="space-y-5 p-6">
        <h2 className="font-semibold">Capacidade e preço</h2>
        <div className="grid grid-cols-2 gap-5 md:grid-cols-4">
          <Field label="Hóspedes">
            <Input name="maxGuests" type="number" min={1} defaultValue={p?.maxGuests ?? 4} />
          </Field>
          <Field label="Banheiros" hint="Total, contando as suítes">
            <Input name="bathrooms" type="number" min={0} defaultValue={p?.bathrooms ?? 1} />
          </Field>
          <Field label="Noite (R$)">
            <Input name="pricePerNight" type="number" min={1} defaultValue={p?.pricePerNight ?? 400} />
          </Field>
          <Field label="Limpeza (R$)">
            <Input name="cleaningFee" type="number" min={0} defaultValue={p?.cleaningFee ?? 0} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-6">
          <Toggle name="petFriendly" label="Aceita pet" defaultChecked={p?.petFriendly} />
          <Toggle name="kidFriendly" label="Bom para crianças" defaultChecked={p?.kidFriendly ?? true} />
          <Toggle name="featured" label="Destaque na home" defaultChecked={p?.featured} />
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <h2 className="font-semibold">Fotos e vídeo da curadoria</h2>
        <ImageUploader name="images" initial={p?.images ?? []} />
        <div className="grid gap-5 md:grid-cols-2">
          <div className="space-y-1.5">
            <span className="text-sm font-medium">Vídeo</span>
            <VideoField name="videoUrl" initial={p?.videoUrl} />
          </div>
          <Field label="Post nas redes sociais (link)">
            <Input name="instagramUrl" defaultValue={p?.instagramUrl ?? ""} placeholder="https://instagram.com/p/…" />
          </Field>
        </div>
      </Card>

      <Card className="space-y-5 p-6">
        <h2 className="font-semibold">Comodidades</h2>
        <CheckboxGrid name="amenities" options={AMENITIES} selected={p?.amenities ?? []} />
        <h2 className="pt-2 font-semibold">Práticas sustentáveis</h2>
        <p className="-mt-3 text-sm text-muted">Com 3 ou mais práticas, a hospedagem ganha o selo sustentável.</p>
        <CheckboxGrid name="sustainability" options={SUSTAINABILITY_PRACTICES} selected={p?.sustainability ?? []} />
      </Card>

      <Card className="space-y-5 p-6">
        <h2 className="font-semibold">Localização e chegada de carro</h2>
        <div className="grid gap-5 md:grid-cols-2">
          <Field label="Região / bairro">
            <Input name="neighborhood" defaultValue={p?.neighborhood ?? ""} />
          </Field>
          <Field label="Dica de estrada">
            <Input name="driveTip" defaultValue={p?.driveTip ?? ""} placeholder="Ex.: últimos 3 km de terra" />
          </Field>
          <Field label="Latitude" hint="Usada para calcular a distância a partir da cidade do hóspede">
            <Input name="latitude" defaultValue={p?.latitude ?? ""} placeholder="-18.0021" />
          </Field>
          <Field label="Longitude">
            <Input name="longitude" defaultValue={p?.longitude ?? ""} placeholder="-43.3769" />
          </Field>
        </div>
      </Card>

      <div className="sticky bottom-0 -mx-4 flex items-center justify-end gap-4 border-t border-line bg-white/95 px-4 py-4 backdrop-blur sm:-mx-8 sm:px-8">
        {state?.error && <p className="mr-auto text-sm text-red-700">{state.error}</p>}
        {state?.ok && <p className="mr-auto text-sm text-forest-700">Alterações salvas.</p>}
        <Button type="submit" disabled={pending}>
          {pending ? "Salvando…" : property ? "Salvar alterações" : "Cadastrar hospedagem"}
        </Button>
      </div>
    </form>
  );
}

function Toggle({ name, label, defaultChecked }: { name: string; label: string; defaultChecked?: boolean }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" name={name} defaultChecked={defaultChecked} className="h-4 w-4 accent-forest-700" />
      {label}
    </label>
  );
}

function CheckboxGrid({ name, options, selected }: { name: string; options: readonly string[]; selected: string[] }) {
  return (
    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
      {options.map((o) => (
        <label key={o} className="flex cursor-pointer items-center gap-2 text-sm">
          <input type="checkbox" name={name} value={o} defaultChecked={selected.includes(o)} className="h-4 w-4 accent-forest-700" />
          {o}
        </label>
      ))}
    </div>
  );
}
