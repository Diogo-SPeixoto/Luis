"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/auth";
import { homeForRole } from "@/lib/session";
import { DEMO_ACCOUNTS, demoLoginEnabled } from "@/lib/demo";
import type { Role } from "@/lib/constants";
import { cookies } from "next/headers";
import { REF_COOKIE } from "@/lib/community/constants";
import { recordSignupReferral } from "@/lib/community/service";
import { getLocale } from "@/i18n/server";
import { dictionaries } from "@/i18n/dictionaries";

export type AuthState = { error?: string } | undefined;

function safeNext(next: FormDataEntryValue | null) {
  const value = typeof next === "string" ? next : "";
  // Só aceita caminhos internos
  return value.startsWith("/") && !value.startsWith("//") ? value : null;
}

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("email"),
  password: z.string().min(1, "password"),
});

export async function login(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const E = dictionaries[await getLocale()].auth.errors;
  const parsed = loginSchema.safeParse({ email: formData.get("email"), password: formData.get("password") });
  if (!parsed.success) return { error: E[parsed.error.issues[0].message as keyof typeof E] ?? E.email };

  const user = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash))) {
    return { error: E.wrong };
  }
  const role = user.role as Role;
  await createSession({ userId: user.id, role, name: user.name });
  redirect(safeNext(formData.get("next")) ?? homeForRole(role));
}

/** Entra direto numa conta de teste, sem senha. Só funciona com DEMO_LOGIN=1 (ou em desenvolvimento). */
export async function demoLogin(formData: FormData): Promise<void> {
  if (!demoLoginEnabled()) redirect("/entrar");
  const key = String(formData.get("account") ?? "") as keyof typeof DEMO_ACCOUNTS;
  const email = DEMO_ACCOUNTS[key];
  if (!email) redirect("/entrar");
  const user = await db.user.findUnique({ where: { email } });
  if (!user) redirect("/entrar");
  const role = user.role as Role;
  await createSession({ userId: user.id, role, name: user.name });
  redirect(safeNext(formData.get("next")) ?? homeForRole(role));
}

const signupSchema = z.object({
  name: z.string().trim().min(2, "name"),
  email: z.string().trim().toLowerCase().email("email"),
  password: z.string().min(6, "short"),
});

export async function signup(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const E = dictionaries[await getLocale()].auth.errors;
  const parsed = signupSchema.safeParse({
    name: formData.get("name"),
    email: formData.get("email"),
    password: formData.get("password"),
  });
  if (!parsed.success) return { error: E[parsed.error.issues[0].message as keyof typeof E] ?? E.email };

  const exists = await db.user.findUnique({ where: { email: parsed.data.email } });
  if (exists) return { error: E.exists };

  // Cadastro público cria sempre conta de hóspede. Proprietários são criados pela administração.
  const user = await db.user.create({
    data: {
      name: parsed.data.name,
      email: parsed.data.email,
      passwordHash: await bcrypt.hash(parsed.data.password, 10),
      role: "GUEST",
    },
  });
  // Comunidade: se a pessoa chegou por um link de indicação, registra quem indicou
  await recordSignupReferral(user.id, (await cookies()).get(REF_COOKIE)?.value).catch(() => null);
  await createSession({ userId: user.id, role: "GUEST", name: user.name });
  redirect(safeNext(formData.get("next")) ?? "/");
}

export async function logout() {
  await destroySession();
  redirect("/");
}
