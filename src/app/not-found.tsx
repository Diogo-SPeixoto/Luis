import Link from "next/link";
import { LogoMark } from "@/components/site/logo";
import { getI18n } from "@/i18n/server";

export default async function NotFound() {
  const { t } = await getI18n();
  return (
    <div className="flex flex-1 flex-col items-center justify-center px-4 py-24 text-center">
      <LogoMark className="h-14 w-auto" />
      <h1 className="mt-6 text-2xl font-semibold">{t.notFound.title}</h1>
      <p className="mt-2 max-w-md text-muted">{t.notFound.text}</p>
      <Link href="/" className="mt-6 rounded-xl bg-forest-700 px-5 py-3 text-sm font-semibold text-white hover:bg-forest-800">
        {t.notFound.back}
      </Link>
    </div>
  );
}
