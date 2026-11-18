import Link from "next/link";
import { LogoMark } from "@/components/site/logo";

export default function NotFound() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <LogoMark className="h-12 w-12" />
      <h1 className="mt-6 text-2xl font-semibold">Essa trilha não leva a lugar nenhum</h1>
      <p className="mt-2 max-w-md text-muted">A página que você procura não existe ou não está mais disponível.</p>
      <Link href="/" className="mt-6 rounded-xl bg-forest-700 px-5 py-3 text-sm font-semibold text-white hover:bg-forest-800">
        Voltar para o início
      </Link>
    </div>
  );
}
