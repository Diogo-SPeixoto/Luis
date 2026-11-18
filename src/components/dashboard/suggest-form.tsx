"use client";

import { useActionState } from "react";
import { suggestChange, type FormState } from "@/actions/properties";
import { Button, Textarea } from "@/components/ui";

export function SuggestForm({ propertyId }: { propertyId: string }) {
  const [state, action, pending] = useActionState<FormState, FormData>(suggestChange.bind(null, propertyId), undefined);
  return (
    <form action={action} className="space-y-3">
      <Textarea name="suggestion" placeholder="Ex.: trocamos o fogão, agora aceitamos pets, mudou o preço da alta temporada…" className="min-h-24" />
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="text-sm text-forest-700">Sugestão enviada para a equipe de curadoria.</p>}
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Enviando…" : "Enviar sugestão"}
      </Button>
    </form>
  );
}
