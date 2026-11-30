import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Auditoria da Comunidade" };

export default function AuditPage() {
  return (
    <>
      <PageHeader title="Auditoria" subtitle="Histórico de ações administrativas e eventos do programa (últimos 300)." />
      <CommunityAdminNav active="auditoria" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Logs />
      </Suspense>
    </>
  );
}

async function Logs() {
  await connection();
  await requireUser(["ADMIN"], "/admin/comunidade/auditoria");
  const logs = await db.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
  const actorIds = [...new Set(logs.map((l) => l.actorId).filter((x): x is string => !!x))];
  const actors = new Map((await db.user.findMany({ where: { id: { in: actorIds } }, select: { id: true, name: true } })).map((u) => [u.id, u.name]));
  if (logs.length === 0) return <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">Nenhum registro ainda.</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full min-w-[720px] text-sm">
        <thead className="border-b border-line bg-sand-50 text-left text-xs text-muted">
          <tr>
            <th className="px-4 py-2 font-medium">Quando</th>
            <th className="px-4 py-2 font-medium">Quem</th>
            <th className="px-4 py-2 font-medium">Ação</th>
            <th className="px-4 py-2 font-medium">Registro</th>
            <th className="px-4 py-2 font-medium">Detalhes</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-line">
          {logs.map((l) => (
            <tr key={l.id} className="align-top">
              <td className="whitespace-nowrap px-4 py-2 text-muted">{l.createdAt.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" })}</td>
              <td className="px-4 py-2">{l.actorId ? (actors.get(l.actorId) ?? l.actorId) : "Sistema"}</td>
              <td className="px-4 py-2 font-medium">{l.action}</td>
              <td className="px-4 py-2 text-muted">
                {l.entity}
                {l.entityId && <span className="block font-mono text-xs">{l.entityId}</span>}
              </td>
              <td className="max-w-md px-4 py-2">
                <code className="block max-h-24 overflow-auto whitespace-pre-wrap break-all text-xs text-muted">{l.data}</code>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
