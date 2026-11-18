import { randomBytes } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { IMAGE_TYPES, MAX_IMAGE_BYTES, MAX_VIDEO_BYTES, UPLOAD_DIR, VIDEO_TYPES } from "@/lib/uploads";

/** Recebe uma foto ou vídeo do computador/celular do admin e devolve a URL. */
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user || user.role !== "ADMIN") return NextResponse.json({ error: "Sem permissão" }, { status: 403 });

  let file: File | null = null;
  try {
    const form = await request.formData();
    const value = form.get("file");
    file = value instanceof File ? value : null;
  } catch {
    return NextResponse.json({ error: "Envio inválido" }, { status: 400 });
  }
  if (!file) return NextResponse.json({ error: "Nenhum arquivo enviado" }, { status: 400 });

  const ext = IMAGE_TYPES[file.type] ?? VIDEO_TYPES[file.type];
  if (!ext) {
    const heic = /heic|heif/i.test(file.type) || /\.(heic|heif)$/i.test(file.name);
    return NextResponse.json(
      {
        error: heic
          ? "Fotos HEIC do iPhone não abrem no navegador. Exporte como JPG ou ative 'Mais compatível' na câmera."
          : "Formato não suportado. Use JPG, PNG, WebP (fotos) ou MP4, WebM, MOV (vídeos).",
      },
      { status: 415 },
    );
  }
  const isVideo = file.type in VIDEO_TYPES;
  const max = isVideo ? MAX_VIDEO_BYTES : MAX_IMAGE_BYTES;
  if (file.size > max) {
    return NextResponse.json({ error: `Arquivo muito grande (máx. ${Math.round(max / 1024 / 1024)} MB)` }, { status: 413 });
  }

  const name = `${Date.now().toString(36)}-${randomBytes(6).toString("hex")}.${ext}`;
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return NextResponse.json({ url: `/uploads/${name}`, kind: isVideo ? "video" : "image" });
}
