"use client";

import Link from "next/link";
import { useActionState } from "react";
import { demoLogin, login, signup, type AuthState } from "@/actions/auth";
import { Button, Field, Input } from "@/components/ui";
import { useI18n } from "@/i18n/client";

const DEMO = [
  { key: "demoGuest", account: "guest" },
  { key: "demoOwner", account: "owner" },
  { key: "demoAdmin", account: "admin" },
] as const;

export function LoginForm({ next, demo = false }: { next?: string; demo?: boolean }) {
  const { t } = useI18n();
  const A = t.auth;
  const [state, action, pending] = useActionState<AuthState, FormData>(login, undefined);

  return (
    <>
      <form action={action} className="space-y-4">
        <input type="hidden" name="next" value={next ?? ""} />
        <Field label={A.email}>
          <Input name="email" type="email" autoComplete="email" required />
        </Field>
        <Field label={A.password}>
          <Input name="password" type="password" autoComplete="current-password" required />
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

      {/* Contas de teste com um clique (DEMO_LOGIN=1). A senha nunca vai para o navegador. */}
      {demo && (
        <div className="mt-8 rounded-2xl bg-sand-50 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">{A.demoAccounts}</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-3">
            {DEMO.map((d) => (
              <form key={d.account} action={demoLogin}>
                <input type="hidden" name="account" value={d.account} />
                <input type="hidden" name="next" value={next ?? ""} />
                <button
                  type="submit"
                  className="w-full rounded-lg border border-line bg-white px-3 py-2 text-sm font-medium hover:border-ink"
                >
                  {A[d.key]}
                </button>
              </form>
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
