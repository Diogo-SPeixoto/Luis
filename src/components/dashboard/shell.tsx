import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth";
import { Logo } from "@/components/site/logo";
import { UserMenu } from "@/components/site/user-menu";
import { DashboardNav, type NavItem } from "./nav";

async function UserArea() {
  const user = await getCurrentUser();
  return <UserMenu user={user ? { name: user.name, role: user.role, avatarUrl: user.avatarUrl } : null} />;
}

export function DashboardShell({ title, items, children }: { title: string; items: NavItem[]; children: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-1 flex-col bg-sand-50">
      <header className="sticky top-0 z-40 border-b border-line bg-white">
        <div className="flex h-16 items-center justify-between gap-4 px-4 sm:px-6">
          <div className="flex items-center gap-4">
            <Logo />
            <span className="hidden rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-700 sm:inline">{title}</span>
          </div>
          <div className="flex items-center gap-3">
            <Link href="/" className="hidden text-sm font-medium text-muted hover:text-ink sm:block">
              Ver site
            </Link>
            <Suspense fallback={<div className="h-[44px] w-[84px] rounded-full border border-line" />}>
              <UserArea />
            </Suspense>
          </div>
        </div>
      </header>
      <div className="flex flex-1 flex-col md:flex-row">
        <aside className="border-b border-line bg-white md:w-60 md:shrink-0 md:border-b-0 md:border-r">
          <Suspense fallback={<DashboardNav items={items} staticFallback />}>
            <DashboardNav items={items} />
          </Suspense>
        </aside>
        <main className="min-w-0 flex-1 px-4 py-8 sm:px-8">{children}</main>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}
