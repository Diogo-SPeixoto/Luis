import type { Metadata } from "next";
import { DashboardShell } from "@/components/dashboard/shell";

export const metadata: Metadata = { title: { default: "Painel do proprietário", template: "%s · Painel do proprietário" } };

const NAV = [
  { href: "/proprietario", label: "Visão geral", exact: true },
  { href: "/proprietario/reservas", label: "Pedidos e reservas" },
  { href: "/proprietario/imovel", label: "Meus imóveis" },
];

export default function OwnerLayout({ children }: { children: React.ReactNode }) {
  return (
    <DashboardShell title="Proprietário" items={NAV}>
      {children}
    </DashboardShell>
  );
}
