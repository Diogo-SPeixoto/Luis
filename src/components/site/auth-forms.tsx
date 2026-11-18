"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { login, signup, type AuthState } from "@/actions/auth";
import { Button, Field, Input } from "@/components/ui";

const DEMO = [
  { label: "Hóspede", email: "hospede@naturaexplore.com" },
  { label: "Proprietária", email: "proprietario@naturaexplore.com" },
  { label: "Administração", email: "admin@naturaexplore.com" },
];

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(login, undefined);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="E-mail">
          <Input ref={emailRef} name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Senha">
          <Input ref={passRef} name="password" type="password" autoComplete="current-password" required />
        </Field>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Entrando…" : "Entrar"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Ainda não tem conta?{" "}
        <Link href={`/cadastro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline">
          Criar conta
        </Link>
      </p>

      <div className="mt-8 rounded-2xl bg-sand-50 p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-muted">Contas da demo (senha demo123)</p>
        <div className="mt-3 grid gap-2 sm:grid-cols-3">
          {DEMO.map((d) => (
            <button
              key={d.email}
              type="button"
              onClick={() => {
                if (emailRef.current) emailRef.current.value = d.email;
                if (passRef.current) passRef.current.value = "demo123";
              }}
              className="rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:border-ink"
            >
              {d.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

export function SignupForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, undefined);
  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label="Seu nome">
          <Input name="name" autoComplete="name" required />
        </Field>
        <Field label="E-mail">
          <Input name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label="Senha" hint="Pelo menos 6 caracteres">
          <Input name="password" type="password" autoComplete="new-password" minLength={6} required />
        </Field>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? "Criando conta…" : "Criar conta"}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        Já tem conta?{" "}
        <Link href={`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline">
          Entrar
        </Link>
      </p>
      <p className="mt-4 text-center text-xs text-muted">
        É proprietário e quer sua casa na Natura Explore? Fale com a nossa equipe: o cadastro de imóveis passa pela curadoria.
      </p>
    </>
  );
}
