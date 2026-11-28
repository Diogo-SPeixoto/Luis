"use client";

import Image from "next/image";
import { useEffect, useState } from "react";
import { Grid3x3, X } from "lucide-react";
import { cn } from "@/lib/format";
import { useI18n } from "@/i18n/client";
import { fmt } from "@/i18n/config";

type Img = { url: string; caption: string | null };

export function Gallery({ images, title }: { images: Img[]; title: string }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  if (images.length === 0) return <div className="aspect-[2/1] rounded-3xl bg-sand-100" />;
  const [main, ...rest] = images;
  const side = rest.slice(0, 4);

  return (
    <>
      <div className="relative">
        <div className={cn("grid gap-2 overflow-hidden rounded-3xl", side.length >= 2 && "md:grid-cols-2")}>
          <button type="button" onClick={() => setOpen(true)} className="relative aspect-[4/3] md:aspect-auto md:h-[460px]">
            <Image src={main.url} alt={main.caption ?? title} fill priority sizes="(max-width: 768px) 100vw, 50vw" className="object-cover transition-opacity hover:opacity-90" />
          </button>
          {side.length >= 2 && (
            <div className={cn("hidden gap-2 md:grid md:h-[460px]", side.length >= 3 ? "grid-cols-2 grid-rows-2" : "grid-rows-2")}>
              {side.map((img, i) => (
                <button
                  key={img.url + i}
                  type="button"
                  onClick={() => setOpen(true)}
                  className={cn("relative", side.length === 3 && i === 0 && "row-span-2")}
                >
                  <Image src={img.url} alt={img.caption ?? title} fill sizes="25vw" className="object-cover transition-opacity hover:opacity-90" />
                </button>
              ))}
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute bottom-4 right-4 flex items-center gap-2 rounded-lg border border-ink/80 bg-white px-3.5 py-2 text-sm font-semibold shadow-sm hover:bg-sand-100"
        >
          <Grid3x3 className="h-4 w-4" /> {t.property.showPhotos}
        </button>
      </div>

      {open && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-white" role="dialog" aria-modal="true" aria-label={fmt(t.property.photosOf, { title })}>
          <div className="sticky top-0 z-10 flex items-center justify-between border-b border-line bg-white px-4 py-3 sm:px-8">
            <button type="button" onClick={() => setOpen(false)} className="rounded-full p-2 hover:bg-sand-100" aria-label={t.common.close}>
              <X className="h-5 w-5" />
            </button>
            <p className="text-sm font-semibold">{title}</p>
            <span className="w-9" />
          </div>
          <div className="mx-auto max-w-3xl space-y-8 px-4 py-8">
            {images.map((img, i) => (
              <figure key={img.url + i}>
                <div className="relative aspect-[4/3] overflow-hidden rounded-xl">
                  <Image src={img.url} alt={img.caption ?? title} fill sizes="(max-width: 768px) 100vw, 768px" className="object-cover" />
                </div>
                {img.caption && <figcaption className="mt-2 text-sm text-muted">{img.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
