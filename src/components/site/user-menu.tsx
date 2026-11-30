"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Menu, CircleUserRound } from "lucide-react";
import { logout } from "@/actions/auth";
import type { Role } from "@/lib/constants";
import { useI18n } from "@/i18n/client";

type MenuUser = { name: string; role: Role; avatarUrl: string | null } | null;

export function UserMenu({ user }: { user: MenuUser }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const links: { href: string; label: string }[] = user
    ? [
        ...(user.role === "ADMIN" ? [{ href: "/admin", label: t.nav.adminPanel }] : []),
        ...(user.role === "OWNER" ? [{ href: "/proprietario", label: t.nav.ownerPanel }] : []),
        { href: "/minhas-viagens", label: t.nav.trips },
        { href: "/favoritos", label: t.nav.favorites },
        { href: "/minha-assinatura", label: t.nav.clubMine },
        { href: "/minha-comunidade", label: t.nav.communityMine },
      ]
    : [
        { href: "/entrar", label: t.nav.login },
        { href: "/cadastro", label: t.nav.signup },
      ];

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t.nav.menu}
        className="flex items-center gap-3 rounded-full border border-line py-1.5 pl-3.5 pr-1.5 transition-shadow hover:shadow-md"
      >
        <Menu className="h-4 w-4" />
        {user?.avatarUrl ? (
          <Image src={user.avatarUrl} alt="" width={30} height={30} className="h-[30px] w-[30px] rounded-full object-cover" />
        ) : user ? (
          <span className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-forest-700 text-xs font-semibold text-white">
            {user.name.charAt(0)}
          </span>
        ) : (
          <CircleUserRound className="h-[30px] w-[30px] text-muted" strokeWidth={1.4} />
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-50 mt-2 w-64 overflow-hidden rounded-2xl border border-line bg-white py-2 shadow-xl">
          {user && (
            <div className="border-b border-line px-4 pb-3 pt-1">
              <p className="text-sm font-semibold">{user.name}</p>
            </div>
          )}
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              onClick={() => setOpen(false)}
              className="block px-4 py-2.5 text-sm hover:bg-sand-100"
            >
              {l.label}
            </Link>
          ))}
          {user && (
            <form action={logout} className="border-t border-line pt-1 mt-1">
              <button type="submit" className="block w-full px-4 py-2.5 text-left text-sm text-muted hover:bg-sand-100">
                {t.nav.logout}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
