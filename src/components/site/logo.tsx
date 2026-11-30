import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/format";
import simboloEscura from "../../../public/brand/simbolo-escura.png";
import simboloClara from "../../../public/brand/simbolo-clara.png";
import nomeEscura from "../../../public/brand/nome-escura.png";
import nomeClara from "../../../public/brand/nome-clara.png";

// Marca Nature Explore (arquivos em public/brand, gerados a partir do logo oficial).
// tone="dark": montanha e nome escuros, para fundos claros (padrão). tone="light": para fundos escuros.
const LOGO_NAME = "Nature Explore";

export function LogoMark({ className, tone = "dark" }: { className?: string; tone?: "dark" | "light" }) {
  return <Image src={tone === "dark" ? simboloEscura : simboloClara} alt="" aria-hidden className={cn("h-8 w-auto", className)} />;
}

export function Logo({ href = "/", className, tone = "dark" }: { href?: string; className?: string; tone?: "dark" | "light" }) {
  return (
    <Link href={href} className={cn("flex shrink-0 items-center gap-2", className)} aria-label={LOGO_NAME}>
      <Image src={tone === "dark" ? simboloEscura : simboloClara} alt="" priority className="h-9 w-auto sm:h-10" />
      <Image src={tone === "dark" ? nomeEscura : nomeClara} alt={LOGO_NAME} priority className="h-6 w-auto sm:h-7" />
    </Link>
  );
}
