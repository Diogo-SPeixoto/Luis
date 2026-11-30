import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/site/auth-forms";
import { Skeleton } from "@/components/ui";
import { getI18n } from "@/i18n/server";

export const metadata: Metadata = { title: "Criar conta" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-14">
      <div>
        <Suspense fallback={<Skeleton className="h-72" />}>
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
      <h1 className="text-2xl font-semibold tracking-tight">{t.auth.signupTitle}</h1>
      <p className="mt-1 mb-8 text-muted">{t.auth.signupText}</p>
    </>
  );
  return (
    <>
      {heading}
      <SignupForm next={typeof sp.next === "string" ? sp.next : undefined} />
    </>
  );
}
