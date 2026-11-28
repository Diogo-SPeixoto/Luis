import { PlayCircle } from "lucide-react";
import { videoSource } from "@/lib/media";
import { cn } from "@/lib/format";

/** Vídeo da curadoria: YouTube/Vimeo embutido, arquivo enviado ou link externo. */
export function VideoPlayer({
  url,
  title,
  poster,
  className,
  watchLabel = "Assistir ao vídeo",
}: {
  url: string;
  title: string;
  poster?: string;
  className?: string;
  watchLabel?: string;
}) {
  const src = videoSource(url);
  if (src.kind === "link") {
    return (
      <a
        href={src.href}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-2 rounded-xl border border-line px-4 py-2.5 text-sm font-semibold hover:border-ink"
      >
        <PlayCircle className="h-4 w-4" /> {watchLabel}
      </a>
    );
  }
  return (
    <div className={cn("relative aspect-video w-full overflow-hidden rounded-2xl bg-ink", className)}>
      {src.kind === "file" ? (
        <video src={src.src} poster={poster} controls playsInline preload="metadata" className="h-full w-full object-cover" aria-label={title} />
      ) : (
        <iframe
          src={src.embed}
          title={title}
          loading="lazy"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      )}
    </div>
  );
}
