import Link from "next/link";
import { cn } from "@/lib/format";

const ITEMS = [
  { key: "visao", href: "/admin/comunidade", label: "Indicadores" },
  { key: "participantes", href: "/admin/comunidade/participantes", label: "Participantes" },
  { key: "financeiro", href: "/admin/comunidade/financeiro", label: "Financeiro" },
  { key: "campanhas", href: "/admin/comunidade/campanhas", label: "Campanhas" },
  { key: "configuracoes", href: "/admin/comunidade/configuracoes", label: "Regras e elegibilidade" },
  { key: "auditoria", href: "/admin/comunidade/auditoria", label: "Auditoria" },
];

export function CommunityAdminNav({ active }: { active: string }) {
  return (
    <nav className="scrollbar-none -mx-1 mb-6 flex gap-1 overflow-x-auto px-1">
      {ITEMS.map((i) => (
        <Link
          key={i.key}
          href={i.href}
          className={cn(
            "shrink-0 rounded-full px-4 py-2 text-sm font-medium transition-colors",
            active === i.key ? "bg-ink text-white" : "border border-line bg-white hover:border-ink",
          )}
        >
          {i.label}
        </Link>
      ))}
    </nav>
  );
}

export const pct = (v: number | null) => (v == null ? "—" : `${(v * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`);
