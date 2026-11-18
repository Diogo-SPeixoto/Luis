"use client";

import { useRef, useState } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Link2, Loader2, Trash2, Upload, Video, X } from "lucide-react";
import { isMediaUrl, toMediaLines, type MediaItem } from "@/lib/media";
import { cn } from "@/lib/format";

// Reduz fotos grandes (celular) antes de enviar: lado maior até 2400px, JPEG 85%.
async function shrinkImage(file: File): Promise<Blob> {
  if (!file.type.startsWith("image/") || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size < 1.5 * 1024 * 1024) return file;
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    return blob ?? file;
  } catch {
    return file; // o servidor decide se aceita
  }
}

async function upload(file: File | Blob, name: string): Promise<string> {
  const body = new FormData();
  body.append("file", file, name);
  const res = await fetch("/api/upload", { method: "POST", body });
  const data = (await res.json().catch(() => ({}))) as { url?: string; error?: string };
  if (!res.ok || !data.url) throw new Error(data.error ?? "Falha no envio");
  return data.url;
}

/**
 * Lista de fotos com envio do computador/celular, link, legenda e ordem.
 * Gera um campo oculto `name` com uma foto por linha ("url | legenda"). A primeira é a capa.
 */
export function ImageUploader({
  name,
  initial = [],
  max = 30,
  captions = true,
  label = "Adicionar fotos",
}: {
  name: string;
  initial?: MediaItem[];
  max?: number;
  captions?: boolean;
  label?: string;
}) {
  const [items, setItems] = useState<MediaItem[]>(initial);
  const [uploading, setUploading] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [linkOpen, setLinkOpen] = useState(false);
  const [link, setLink] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFiles(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = Array.from(files).slice(0, Math.max(0, max - items.length));
    if (list.length < files.length) setError(`Limite de ${max} ${max === 1 ? "foto" : "fotos"}.`);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const blob = await shrinkImage(file);
        const url = await upload(blob, blob === file ? file.name : file.name.replace(/\.\w+$/, "") + ".jpg");
        setItems((prev) => (max === 1 ? [{ url, caption: null }] : [...prev, { url, caption: null }]));
      } catch (e) {
        setError(`${file.name}: ${(e as Error).message}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (inputRef.current) inputRef.current.value = "";
  }

  function addLink() {
    const url = link.trim();
    if (!isMediaUrl(url)) return setError("Cole um link começando com https://");
    setError(null);
    setItems((prev) => (max === 1 ? [{ url, caption: null }] : [...prev, { url, caption: null }].slice(0, max)));
    setLink("");
    setLinkOpen(false);
  }

  const move = (i: number, d: -1 | 1) =>
    setItems((prev) => {
      const next = [...prev];
      const j = i + d;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const full = items.length >= max && max !== 1;

  return (
    <div>
      <input type="hidden" name={name} value={toMediaLines(items)} />
      <input ref={inputRef} type="file" accept="image/*" multiple={max > 1} className="hidden" onChange={(e) => onFiles(e.target.files)} />

      {items.length > 0 && (
        <ul className={cn("mb-4 grid gap-4", max === 1 ? "max-w-sm" : "sm:grid-cols-2 lg:grid-cols-3")}>
          {items.map((item, i) => (
            <li key={`${item.url}-${i}`} className="overflow-hidden rounded-xl border border-line bg-white">
              <div className="relative aspect-[4/3] bg-sand-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.url} alt={item.caption ?? ""} className="h-full w-full object-cover" />
                {i === 0 && max > 1 && (
                  <span className="absolute left-2 top-2 rounded-full bg-white/95 px-2 py-0.5 text-xs font-semibold">Capa</span>
                )}
                <div className="absolute right-2 top-2 flex gap-1">
                  {max > 1 && (
                    <>
                      <IconButton label="Mover para a esquerda" onClick={() => move(i, -1)} disabled={i === 0}>
                        <ArrowLeft className="h-3.5 w-3.5" />
                      </IconButton>
                      <IconButton label="Mover para a direita" onClick={() => move(i, 1)} disabled={i === items.length - 1}>
                        <ArrowRight className="h-3.5 w-3.5" />
                      </IconButton>
                    </>
                  )}
                  <IconButton label="Remover foto" onClick={() => setItems((prev) => prev.filter((_, j) => j !== i))}>
                    <Trash2 className="h-3.5 w-3.5" />
                  </IconButton>
                </div>
              </div>
              {captions && (
                <input
                  value={item.caption ?? ""}
                  onChange={(e) => setItems((prev) => prev.map((p, j) => (j === i ? { ...p, caption: e.target.value || null } : p)))}
                  placeholder="Legenda (opcional)"
                  className="w-full border-t border-line px-3 py-2 text-sm focus:outline-none"
                />
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={full || uploading > 0}
          className="inline-flex h-11 items-center gap-2 rounded-xl bg-forest-700 px-4 text-sm font-semibold text-white hover:bg-forest-800 disabled:bg-forest-300"
        >
          {uploading > 0 ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />}
          {uploading > 0 ? `Enviando ${uploading}…` : max === 1 && items.length ? "Trocar foto" : label}
        </button>
        <button
          type="button"
          onClick={() => setLinkOpen((o) => !o)}
          disabled={full}
          className="inline-flex h-11 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold hover:border-ink disabled:opacity-50"
        >
          <Link2 className="h-4 w-4" /> Colar link
        </button>
        <span className="text-xs text-muted">Do computador ou da galeria do celular. {max > 1 && "A primeira foto é a capa."}</span>
      </div>
      {linkOpen && (
        <div className="mt-3 flex gap-2">
          <input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addLink();
              }
            }}
            placeholder="https://…"
            className="h-11 flex-1 rounded-xl border border-line px-4 text-sm focus:border-forest-600 focus:outline-none"
          />
          <button type="button" onClick={addLink} className="h-11 rounded-xl border border-ink px-4 text-sm font-semibold">
            Adicionar
          </button>
        </div>
      )}
      {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
    </div>
  );
}

function IconButton({ label, onClick, disabled, children }: { label: string; onClick: () => void; disabled?: boolean; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="flex h-7 w-7 items-center justify-center rounded-full bg-white/95 text-ink shadow-sm hover:bg-white disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/** Vídeo: link (YouTube, Vimeo, Instagram…) ou arquivo enviado do computador/celular. */
export function VideoField({ name, initial }: { name: string; initial?: string | null }) {
  const [url, setUrl] = useState(initial ?? "");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  async function onFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      setUrl(await upload(file, file.name));
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  const isFile = url.startsWith("/uploads/");
  return (
    <div className="space-y-2">
      <input type="hidden" name={name} value={url} />
      <input ref={inputRef} type="file" accept="video/mp4,video/webm,video/quicktime" className="hidden" onChange={(e) => onFile(e.target.files?.[0])} />
      {isFile ? (
        <div className="flex items-center gap-3 rounded-xl border border-line px-4 py-3 text-sm">
          <Video className="h-4 w-4 text-forest-600" />
          <span className="flex-1 truncate">Vídeo enviado ({url.split("/").pop()})</span>
          <button type="button" onClick={() => setUrl("")} aria-label="Remover vídeo" className="text-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : (
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="https://youtube.com/… ou envie um arquivo"
          className="h-11 w-full rounded-xl border border-line px-4 text-sm focus:border-forest-600 focus:outline-none focus:ring-2 focus:ring-forest-100"
        />
      )}
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={uploading}
        className="inline-flex h-10 items-center gap-2 rounded-xl border border-line px-4 text-sm font-semibold hover:border-ink disabled:opacity-60"
      >
        {uploading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
        {uploading ? "Enviando vídeo…" : "Enviar vídeo do computador/celular"}
      </button>
      {error && <p className="text-sm text-red-700">{error}</p>}
    </div>
  );
}
