"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toggleFavorite } from "@/actions/engagement";
import { cn } from "@/lib/format";
import { useI18n } from "@/i18n/client";

export function FavoriteButton({
  propertyId,
  initial,
  variant = "overlay",
}: {
  propertyId: string;
  initial: boolean;
  variant?: "overlay" | "inline";
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [favorited, setOptimistic] = useOptimistic(initial);

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    startTransition(async () => {
      setOptimistic(!favorited);
      const res = await toggleFavorite(propertyId);
      if (res.needsLogin) router.push(`/entrar?next=${encodeURIComponent(window.location.pathname)}`);
    });
  }

  if (variant === "inline") {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={pending}
        className="inline-flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium underline-offset-4 hover:bg-sand-100 hover:underline"
      >
        <Heart className={cn("h-4 w-4", favorited && "fill-clay-500 text-clay-500")} />
        {favorited ? t.cards.saved : t.cards.saveShort}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={favorited ? t.cards.remove : t.cards.save}
      className="absolute right-3 top-3 z-10 rounded-full p-1.5 transition-transform active:scale-90"
    >
      <Heart
        className={cn(
          "h-6 w-6 drop-shadow-[0_1px_2px_rgba(0,0,0,0.5)]",
          favorited ? "fill-clay-500 text-white" : "fill-black/30 text-white",
        )}
        strokeWidth={2}
      />
    </button>
  );
}
