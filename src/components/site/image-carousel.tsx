"use client";

import Image from "next/image";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/format";
import { useI18n } from "@/i18n/client";

export function ImageCarousel({ images, alt, priority }: { images: string[]; alt: string; priority?: boolean }) {
  const { t } = useI18n();
  const [index, setIndex] = useState(0);
  const count = images.length;
  if (count === 0) return <div className="h-full w-full bg-sand-100" />;

  function go(e: React.MouseEvent, delta: number) {
    e.preventDefault();
    e.stopPropagation();
    setIndex((i) => (i + delta + count) % count);
  }

  return (
    <div className="group/carousel relative h-full w-full">
      <Image
        src={images[index]}
        alt={alt}
        fill
        priority={priority}
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
        className="object-cover"
      />
      {count > 1 && (
        <>
          <button
            type="button"
            aria-label={t.cards.prevPhoto}
            onClick={(e) => go(e, -1)}
            className="absolute left-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 opacity-0 shadow transition-opacity group-hover/carousel:opacity-100"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={t.cards.nextPhoto}
            onClick={(e) => go(e, 1)}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-full bg-white/90 p-1.5 opacity-0 shadow transition-opacity group-hover/carousel:opacity-100"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {images.map((_, i) => (
              <span key={i} className={cn("h-1.5 w-1.5 rounded-full", i === index ? "bg-white" : "bg-white/55")} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
