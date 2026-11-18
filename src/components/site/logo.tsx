import Link from "next/link";
import { BRAND } from "@/lib/brand";
import { cn } from "@/lib/format";

export function LogoMark({ className }: { className?: string }) {
  // Montanha + estrada: viagem de carro rumo à natureza
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" className={cn("h-8 w-8", className)}>
      <rect width="32" height="32" rx="9" className="fill-forest-700" />
      <path d="M5 23 L13 11 L18 18 L21 14 L27 23 Z" className="fill-forest-200" />
      <path d="M16 27 C16 24 14.5 22.5 13 21" strokeWidth="2" strokeLinecap="round" fill="none" className="stroke-clay-400" />
      <circle cx="23" cy="9" r="2.5" className="fill-clay-400" />
    </svg>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("flex items-center gap-2.5 shrink-0", className)} aria-label={BRAND.name}>
      <LogoMark />
      <span className="text-lg font-bold tracking-tight text-forest-800">
        Natura<span className="font-medium text-clay-600"> Explore</span>
      </span>
    </Link>
  );
}
