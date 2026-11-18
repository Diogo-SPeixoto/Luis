"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/format";

export type NavItem = { href: string; label: string; exact?: boolean };

export function DashboardNav({ items, staticFallback }: { items: NavItem[]; staticFallback?: boolean }) {
  if (staticFallback) return <NavLinks items={items} pathname={null} />;
  return <ActiveNav items={items} />;
}

function ActiveNav({ items }: { items: NavItem[] }) {
  const pathname = usePathname();
  return <NavLinks items={items} pathname={pathname} />;
}

function NavLinks({ items, pathname }: { items: NavItem[]; pathname: string | null }) {
  return (
    <nav className="scrollbar-none flex gap-1 overflow-x-auto p-3 md:flex-col md:p-4">
      {items.map((item) => {
        const active =
          pathname !== null && (item.exact ? pathname === item.href : pathname === item.href || pathname.startsWith(`${item.href}/`));
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cn(
              "shrink-0 rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-forest-50 text-forest-800" : "text-ink/75 hover:bg-sand-100 hover:text-ink",
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
