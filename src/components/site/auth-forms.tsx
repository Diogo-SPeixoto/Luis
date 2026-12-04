"use client";

import Link from "next/link";
import { useActionState, useRef } from "react";
import { login, signup, type AuthState } from "@/actions/auth";
import { Button, Field, Input } from "@/components/ui";
import { useI18n } from "@/i18n/client";

const DEMO = [
  { key: "demoGuest", email: "hospede@natureexplore.com" },
  { key: "demoOwner", email: "proprietario@natureexplore.com" },
  { key: "demoAdmin", email: "admin@natureexplore.com" },
] as const;

export function LoginForm({ next }: { next?: string }) {
  const { t } = useI18n();
  const A = t.auth;
  const [state, action, pending] = useActionState<AuthState, FormData>(login, undefined);
  const emailRef = useRef<HTMLInputElement>(null);
  const passRef = useRef<HTMLInputElement>(null);

  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label={A.email}>
          <Input ref={emailRef} name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label={A.password}>
          <Input ref={passRef} name="password" type="password" autoComplete="current-password" required />
        </Field>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? A.entering : A.enter}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {A.noAccount}{" "}
        <Link href={`/cadastro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline">
          {A.create}
        </Link>
      </p>

      {/* Atalhos com a senha da demonstração: só no computador de desenvolvimento, nunca no site publicado. */}
      {process.env.NODE_ENV !== "production" && (
        <div className="mt-8 rounded-2xl bg-sand-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{A.demoAccounts}</p>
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
                {A[d.key]}
              </button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}

export function SignupForm({ next }: { next?: string }) {
  const { t } = useI18n();
  const A = t.auth;
  const [state, action, pending] = useActionState<AuthState, FormData>(signup, undefined);
  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label={A.name}>
          <Input name="name" autoComplete="name" required />
        </Field>
        <Field label={A.email}>
          <Input name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label={A.password} hint={A.passwordHint}>
          <Input name="password" type="password" autoComplete="new-password" minLength={6} required />
        </Field>
        {state?.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{state.error}</p>}
        <Button type="submit" size="lg" className="w-full" disabled={pending}>
          {pending ? A.creating : A.create}
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-muted">
        {A.hasAccount}{" "}
        <Link href={`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="font-semibold text-ink underline">
          {A.enter}
        </Link>
      </p>
      <p className="mt-4 text-center text-xs text-muted">
        {A.ownerNote}
      </p>
    </>
  );
}
