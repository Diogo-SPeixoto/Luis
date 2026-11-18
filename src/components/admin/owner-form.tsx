"use client";

import { useActionState, useEffect, useRef } from "react";
import { createOwner } from "@/actions/content";
import type { FormState } from "@/actions/properties";
import { Button, Field, Input } from "@/components/ui";

export function OwnerForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(createOwner, undefined);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok) ref.current?.reset();
  }, [state]);
  return (
    <form ref={ref} action={action} className="space-y-4">
      <Field label="Nome">
        <Input name="name" required />
      </Field>
      <Field label="E-mail">
        <Input name="email" type="email" required />
      </Field>
      <Field label="Telefone">
        <Input name="phone" placeholder="(38) 9…" />
      </Field>
      <Field label="Senha provisória" hint="Envie ao proprietário junto com o e-mail">
        <Input name="password" type="text" minLength={6} required />
      </Field>
      {state?.error && <p className="text-sm text-red-700">{state.error}</p>}
      {state?.ok && <p className="text-sm text-forest-700">Conta de proprietário criada.</p>}
      <Button type="submit" className="w-full" disabled={pending}>
        {pending ? "Criando…" : "Criar proprietário"}
      </Button>
    </form>
  );
}
