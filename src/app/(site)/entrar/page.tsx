import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/site/auth-forms";
import { Skeleton } from "@/components/ui";
import { getI18n } from "@/i18n/server";
import { demoLoginEnabled } from "@/lib/demo";

export const metadata: Metadata = { title: "Entrar" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-14">
      <div>
        <Suspense fallback={<Skeleton className="h-64" />}>
          <WithNext searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function WithNext({ searchParams }: { searchParams: SearchParams }) {
  const [sp, { t }] = await Promise.all([searchParams, getI18n()]);
  const heading = (
    <>
      <h1 className="text-2xl font-semibold tracking-tight">{t.auth.welcome}</h1>
      <p className="mt-1 mb-8 text-muted">{t.auth.welcomeText}</p>
    </>
  );
  return (
    <>
      {heading}
      <LoginForm next={typeof sp.next === "string" ? sp.next : undefined} demo={demoLoginEnabled()} />
    </>
  );
}
