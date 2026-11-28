import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { connection } from "next/server";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Prisma } from "@/generated/prisma/client";
import { brlCents } from "@/lib/community/calc";
import {
  CATEGORY_LABEL,
  CREATOR_STATUS_LABEL,
  MEMBER_CATEGORIES,
  MEMBER_STATUS_LABEL,
  MEMBER_STATUSES,
  type CreatorStatus,
  type MemberCategory,
  type MemberStatus,
} from "@/lib/community/constants";
import { fullDate } from "@/lib/format";
import { Badge, Button, Input, Select, Skeleton } from "@/components/ui";
import { PageHeader } from "@/components/dashboard/shell";
import { CommunityAdminNav } from "@/components/admin/community-nav";

export const metadata: Metadata = { title: "Participantes da Comunidade" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;
const str = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");

export default function MembersPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <>
      <PageHeader title="Participantes" subtitle="Pesquise, filtre e abra um participante para ver desempenho, comissões e histórico." />
      <CommunityAdminNav active="participantes" />
      <Suspense fallback={<Skeleton className="h-96" />}>
        <Members searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Members({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  await requireUser(["ADMIN"], "/admin/comunidade/participantes");
  const sp = await searchParams;
  const q = str(sp.q).trim();
  const categoria = str(sp.categoria);
  const status = str(sp.status);
  const criador = str(sp.criador);

  const where: Prisma.CommunityMemberWhereInput = {};
  if (q) where.OR = [{ code: { contains: q.toUpperCase() } }, { user: { name: { contains: q } } }, { user: { email: { contains: q.toLowerCase() } } }];
  if ((MEMBER_CATEGORIES as readonly string[]).includes(categoria)) where.category = categoria;
  if ((MEMBER_STATUSES as readonly string[]).includes(status)) where.status = status;
  if (criador) where.creatorStatus = criador;

  const members = await db.communityMember.findMany({
    where,
    include: {
      user: { select: { name: true, email: true } },
      _count: { select: { clicks: true, referrals: true, commissions: true } },
      commissions: { where: { status: { not: "CANCELADA" } }, select: { amount: true } },
    },
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return (
    <>
      <form className="mb-4 grid gap-2 rounded-2xl border border-line bg-white p-3 sm:grid-cols-[1fr_160px_160px_190px_auto]">
        <Input name="q" defaultValue={q} placeholder="Nome, e-mail ou código" />
        <Select name="categoria" defaultValue={categoria}>
          <option value="">Todas as categorias</option>
          {MEMBER_CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABEL[c]}
            </option>
          ))}
        </Select>
        <Select name="status" defaultValue={status}>
          <option value="">Qualquer status</option>
          {MEMBER_STATUSES.map((s) => (
            <option key={s} value={s}>
              {MEMBER_STATUS_LABEL[s]}
            </option>
          ))}
        </Select>
        <Select name="criador" defaultValue={criador}>
          <option value="">Criador: todos</option>
          {Object.entries(CREATOR_STATUS_LABEL).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </Select>
        <Button type="submit" variant="outline">
          Filtrar
        </Button>
      </form>

      {members.length === 0 ? (
        <p className="rounded-2xl border border-dashed border-line px-6 py-12 text-center text-sm text-muted">Nenhum participante encontrado.</p>
      ) : (
        <div className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {members.map((m) => (
            <Link key={m.id} href={`/admin/comunidade/participantes/${m.id}`} className="flex flex-wrap items-center gap-3 p-4 hover:bg-sand-50">
              <div className="min-w-0 flex-1">
                <p className="font-semibold">
                  {m.user.name} <span className="font-mono text-xs font-normal text-muted">{m.code}</span>
                </p>
                <p className="truncate text-sm text-muted">
                  {m.user.email} · desde {fullDate(m.createdAt)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs text-muted">
                <span>{m._count.clicks} cliques</span>·<span>{m._count.referrals} cadastros</span>·<span>{m._count.commissions} reservas</span>·
                <span className="font-semibold text-ink">{brlCents(m.commissions.reduce((s, c) => s + c.amount, 0))}</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Badge tone={m.category === "CRIADOR" ? "clay" : m.category === "EMBAIXADOR" ? "green" : "neutral"}>{CATEGORY_LABEL[m.category as MemberCategory]}</Badge>
                {m.creatorStatus && m.creatorStatus !== "APROVADO" && <Badge tone="amber">{CREATOR_STATUS_LABEL[m.creatorStatus as CreatorStatus]}</Badge>}
                {m.status !== "ATIVO" && <Badge tone="red">{MEMBER_STATUS_LABEL[m.status as MemberStatus]}</Badge>}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
