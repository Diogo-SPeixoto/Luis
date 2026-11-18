"use client";

import { useActionState } from "react";
import { updateCuration, type FormState } from "@/actions/properties";
import { CURATION_STEPS, type Curation } from "@/lib/constants";
import { Button, Textarea } from "@/components/ui";

export function CurationForm({ propertyId, curation, notes }: { propertyId: string; curation: Curation; notes: string | null }) {
  const [state, action, pending] = useActionState<FormState, FormData>(updateCuration.bind(null, propertyId), undefined);
  return (
    <form action={action} className="space-y-4">
      <ul className="space-y-2.5">
        {CURATION_STEPS.map((s) => (
          <li key={s.key}>
            <label className="flex cursor-pointer items-center gap-2.5 text-sm">
              <input type="checkbox" name={s.key} defaultChecked={!!curation[s.key]} className="h-4 w-4 accent-forest-700" />
              {s.label}
            </label>
          </li>
        ))}
      </ul>
      <Textarea name="curationNotes" defaultValue={notes ?? ""} placeholder="Anotações da equipe e sugestões do proprietário" className="min-h-28 text-xs" />
      <div className="flex items-center gap-3">
        <Button type="submit" variant="outline" size="sm" disabled={pending}>
          {pending ? "Salvando…" : "Salvar checklist"}
        </Button>
        {state?.ok && <span className="text-xs text-forest-700">Salvo</span>}
        {state?.error && <span className="text-xs text-red-700">{state.error}</span>}
      </div>
    </form>
  );
}
