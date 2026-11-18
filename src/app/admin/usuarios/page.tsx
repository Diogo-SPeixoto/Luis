import type { Metadata } from "next";
import Image from "next/image";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { setUserRole } from "@/actions/content";
import { ROLE_LABEL, type Role } from "@/lib/constants";
import { fullDate } from "@/lib/format";
import { Badge, Card, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { ActionButton } from "@/components/action-button";
import { OwnerForm } from "@/components/admin/owner-form";

export const metadata: Metadata = { title: "Usuários" };

export default function AdminUsersPage() {
  return (
    <>
      <PageHeader title="Usuários" subtitle="Hóspedes se cadastram sozinhos. Contas de proprietário são criadas aqui." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Suspense fallback={<Skeleton className="h-96" />}>
          <Users />
        </Suspense>
        <Card className="h-fit p-6">
          <h2 className="mb-4 font-semibold">Novo proprietário</h2>
          <OwnerForm />
        </Card>
      </div>
    </>
  );
}

const tone = { ADMIN: "clay", OWNER: "green", GUEST: "neutral" } as const;

async function Users() {
  await connection();
  const admin = await requireUser(["ADMIN"], "/admin/usuarios");
  const users = await db.user.findMany({
    include: { _count: { select: { properties: true, bookings: true } } },
    orderBy: [{ role: "asc" }, { name: "asc" }],
  });
  return (
    <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
      {users.map((u) => (
        <div key={u.id} className="flex flex-wrap items-center gap-4 p-4">
          {u.avatarUrl ? (
            <Image src={u.avatarUrl} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
          ) : (
            <span className="flex h-10 w-10 items-center justify-center rounded-full bg-forest-700 text-sm text-white">{u.name[0]}</span>
          )}
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{u.name}</p>
            <p className="truncate text-sm text-muted">
              {u.email} · desde {fullDate(u.createdAt)}
            </p>
          </div>
          <div className="flex items-center gap-3 text-sm text-muted">
            {u.role === "OWNER" && <span>{u._count.properties} imóveis</span>}
            {u.role === "GUEST" && <span>{u._count.bookings} reservas</span>}
            <Badge tone={tone[u.role as Role]}>{ROLE_LABEL[u.role as Role]}</Badge>
            {u.id !== admin.id && u.role === "GUEST" && (
              <ActionButton action={setUserRole.bind(null, u.id, "OWNER")} confirm={`Tornar ${u.name} proprietário?`}>
                Tornar proprietário
              </ActionButton>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}
