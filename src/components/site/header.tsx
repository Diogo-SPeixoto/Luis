import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { getI18n } from "@/i18n/server";
import { Container } from "@/components/ui";
import { Logo } from "./logo";
import { UserMenu } from "./user-menu";
import { LanguageSwitcher } from "./language-switcher";

async function UserArea() {
  const user = await getCurrentUser();
  return <UserMenu user={user ? { name: user.name, role: user.role, avatarUrl: user.avatarUrl } : null} />;
}

export async function SiteHeader() {
  const { t } = await getI18n();
  const nav = [
    { href: "/hospedagens", label: t.nav.properties },
    { href: "/experiencias", label: t.nav.experiences },
    { href: "/kits", label: t.nav.kits },
    { href: "/clube", label: t.nav.club },
    { href: "/comunidade", label: t.nav.community },
    { href: "/destinos/sao-goncalo-do-rio-preto", label: t.nav.destination },
  ];
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      <Container className="flex h-[72px] items-center justify-between gap-4">
        <Logo />
        <nav className="hidden items-center gap-0.5 lg:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className="rounded-full px-3.5 py-2 text-sm font-medium text-ink/80 transition-colors hover:bg-sand-100 hover:text-ink"
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher />
          <Suspense fallback={<div className="h-[44px] w-[84px] rounded-full border border-line" />}>
            <UserArea />
          </Suspense>
        </div>
      </Container>
      {/* Navegação no celular e em telas médias */}
      <nav className="scrollbar-none flex gap-1 overflow-x-auto border-t border-line px-4 py-2 lg:hidden">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-ink/80 hover:bg-sand-100">
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
