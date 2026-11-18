// Fotos e vídeos: links externos (https://…) ou arquivos enviados (/uploads/…)

export const UPLOAD_PATH = /^\/uploads\/[a-z0-9][a-z0-9._-]*$/;

export function isMediaUrl(url: string) {
  return /^https?:\/\/\S+$/.test(url) || UPLOAD_PATH.test(url);
}

export type MediaItem = { url: string; caption: string | null };

/** Formato trafegado pelo formulário: uma foto por linha, "url | legenda". */
export function parseMediaLines(text: string): MediaItem[] {
  return text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((line) => {
      const [url, ...caption] = line.split("|");
      return { url: url.trim(), caption: caption.join("|").trim() || null };
    });
}

export function toMediaLines(items: MediaItem[]) {
  return items.map((i) => (i.caption ? `${i.url} | ${i.caption}` : i.url)).join("\n");
}

export type VideoSource =
  | { kind: "youtube"; embed: string }
  | { kind: "vimeo"; embed: string }
  | { kind: "file"; src: string }
  | { kind: "link"; href: string };

export function videoSource(url: string): VideoSource {
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{6,})/);
  if (yt) return { kind: "youtube", embed: `https://www.youtube-nocookie.com/embed/${yt[1]}?rel=0` };
  const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
  if (vimeo) return { kind: "vimeo", embed: `https://player.vimeo.com/video/${vimeo[1]}` };
  if (UPLOAD_PATH.test(url) || /\.(mp4|webm|mov|m4v)(\?|$)/i.test(url)) return { kind: "file", src: url };
  return { kind: "link", href: url };
}
