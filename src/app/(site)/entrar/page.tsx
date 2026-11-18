import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "@/components/site/auth-forms";
import { Skeleton } from "@/components/ui";

export const metadata: Metadata = { title: "Entrar" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default function LoginPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 py-14">
      <h1 className="text-2xl font-semibold tracking-tight">Bem-vindo de volta</h1>
      <p className="mt-1 text-muted">Entre para pedir reservas, salvar favoritos e acompanhar suas viagens.</p>
      <div className="mt-8">
        <Suspense fallback={<Skeleton className="h-64" />}>
          <WithNext searchParams={searchParams} />
        </Suspense>
      </div>
    </div>
  );
}

async function WithNext({ searchParams }: { searchParams: SearchParams }) {
  const sp = await searchParams;
  return <LoginForm next={typeof sp.next === "string" ? sp.next : undefined} />;
}
