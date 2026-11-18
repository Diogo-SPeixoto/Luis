import type { Metadata } from "next";
import { Suspense } from "react";
import { SignupForm } from "@/components/site/auth-forms";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Criar conta" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function SignupPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-14">
      <h1 className="text-2xl font-semibold tracking-tight">Criar conta</h1>
      <p className="mt-1 text-muted">Leva menos de um minuto. Depois é só escolher para onde levar a família.</p>
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-72" />}>
          <WithNext searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function WithNext({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return <SignupForm next={typeof sp.next === "string" ? sp.next : undefined} />;
}
