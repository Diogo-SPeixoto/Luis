"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/format";
import { useI18n } from "@/i18n/client";

export type HeroSlide = {
  id: string;
  eyebrow: string | null;
  title: string;
  subtitle: string | null;
  imageUrl: string;
  ctaLabel: string | null;
  ctaHref: string | null;
};

/** Banners do topo da home (editáveis no admin). Troca sozinho a cada 7s; pausa ao passar o mouse. */
export function HeroCarousel({ slides, children }: { slides: HeroSlide[]; children: ReactNode }) {
  const { locale } = useI18n();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;

  useEffect(() => {
    if (count < 2 || paused) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 7000);
    return () => clearInterval(t);
  }, [count, paused]);

  const slide = slides[index] ?? slides[0];
  const go = (d: number) => setIndex((i) => (i + d + count) % count);

  return (
    <div
      className="relative overflow-hidden rounded-[28px] bg-forest-800"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription={locale === "en" ? "carousel" : "carrossel"}
    >
      {slides.map((s, i) => (
        <Image
          key={s.id}
          src={s.imageUrl}
          alt=""
          fill
          priority={i === 0}
          sizes="100vw"
          className={cn("object-cover transition-opacity duration-1000", i === index ? "opacity-100" : "opacity-0")}
        />
      ))}
      <div className="absolute inset-0 bg-gradient-to-b from-black/45 via-black/20 to-black/55" />
      <div className="relative flex min-h-[520px] flex-col justify-end px-5 pb-8 pt-24 sm:min-h-[560px] sm:px-10 sm:pb-10">
        {slide && (
          <div key={slide.id} className="animate-[fadeUp_.6s_ease-out] max-w-2xl text-white">
            {slide.eyebrow && (
              <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-sm font-medium backdrop-blur">{slide.eyebrow}</p>
            )}
            <h1 className="text-4xl font-bold leading-[1.05] tracking-tight sm:text-6xl">{slide.title}</h1>
            {slide.subtitle && <p className="mt-4 max-w-xl text-base text-white/90 sm:text-lg">{slide.subtitle}</p>}
            {slide.ctaLabel && slide.ctaHref && (
              <Link
                href={slide.ctaHref}
                className="mt-5 inline-flex items-center gap-2 rounded-full bg-white px-5 py-2.5 text-sm font-semibold text-ink transition-transform hover:scale-[1.02]"
              >
                {slide.ctaLabel} <ArrowRight className="h-4 w-4" />
              </Link>
            )}
          </div>
        )}
        <div className="mt-8 max-w-4xl">{children}</div>
        {count > 1 && (
          <div className="absolute right-5 top-5 flex items-center gap-2 sm:right-8 sm:top-8">
            <button type="button" onClick={() => go(-1)} aria-label={locale === "en" ? "Previous banner" : "Banner anterior"} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/35">
              <ChevronLeft className="h-4 w-4" />
            </button>
            <div className="flex gap-1.5">
              {slides.map((s, i) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Banner ${i + 1}`}
                  aria-current={i === index}
                  className={cn("h-2 rounded-full transition-all", i === index ? "w-6 bg-white" : "w-2 bg-white/50 hover:bg-white/80")}
                />
              ))}
            </div>
            <button type="button" onClick={() => go(1)} aria-label={locale === "en" ? "Next banner" : "Próximo banner"} className="flex h-9 w-9 items-center justify-center rounded-full bg-white/20 text-white backdrop-blur hover:bg-white/35">
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
