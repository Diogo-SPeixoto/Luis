import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/shell";

export const metadata: Metadata = { title: { default: "Administração", template: "%s · Administração" } };

const NAV = [
  { href: "/admin", label: "Visão geral", exact: true },
  { href: "/admin/curadoria", label: "Curadoria" },
  { href: "/admin/imoveis", label: "Hospedagens" },
  { href: "/admin/experiencias", label: "Experiências" },
  { href: "/admin/kits", label: "Kits" },
  { href: "/admin/reservas", label: "Reservas" },
  { href: "/admin/origens", label: "Origem dos hóspedes" },
  { href: "/admin/clube", label: "Clube Natura" },
  { href: "/admin/comunidade", label: "Comunidade" },
  { href: "/admin/pagina-inicial", label: "Página inicial" },
  { href: "/admin/categorias", label: "Categorias" },
  { href: "/admin/usuarios", label: "Usuários" },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell title="Administração" items={NAV}>
      {children}
    </DashboardShell>
  );
}
