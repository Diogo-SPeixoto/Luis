import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { Container } from "@/components/ui";
import { Logo } from "./logo";
import { UserMenu } from "./user-menu";

const NAV = [
  { href: "/hospedagens", label: "Hospedagens" },
  { href: "/experiencias", label: "Experiências" },
  { href: "/kits", label: "Kits completos" },
  { href: "/clube", label: "Clube" },
  { href: "/destinos/sao-goncalo-do-rio-preto", label: "O destino" },
];

async function UserArea() {
  const user = await getCurrentUser();
  return <UserMenu user={user ? { name: user.name, role: user.role, avatarUrl: user.avatarUrl } : null} />;
}

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <Container className="flex h-[72px] items-center justify-between gap-6">
        <Logo />
        <nav className="hidden items-center gap-1 md:flex">
          {NAV.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-full px-4 py-2 text-sm font-medium text-ink/80 transition-colors hover:bg-sand-100 hover:text-ink"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <Suspense fallback={<div className="h-[44px] w-[84px] rounded-full border border-line" />}>
          <UserArea />
        </Suspense>
      </Container>
      {/* Navegação no celular */}
      <nav className="scrollbar-none flex gap-1 overflow-x-auto border-t border-line px-4 py-2 md:hidden">
        {NAV.map((n) => (
          <Link key={n.href} href={n.href} className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-ink/80 hover:bg-sand-100">
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
