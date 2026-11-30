import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getSession } from "@/lib/auth";
import { recordClick } from "@/lib/community/service";
import { getCommunitySettings } from "@/lib/community/settings";
import { REF_COOKIE, VISITOR_COOKIE } from "@/lib/community/constants";

// Link exclusivo de indicação: /c/CODIGO?para=/hospedagens/casa&o=qr
// Registra o clique, guarda o "último clique válido" num cookie e leva a pessoa à página indicada.

const SOURCES: Record<string, string> = { qr: "QR", wa: "WHATSAPP" };

function safePath(value: string | null) {
  return value && value.startsWith("/") && !value.startsWith("//") && !value.startsWith("/c/") ? value.slice(0, 200) : "/";
}

export async function GET(request: NextRequest, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const path = safePath(request.nextUrl.searchParams.get("para"));
  const source = SOURCES[request.nextUrl.searchParams.get("o") ?? ""] ?? "LINK";
  const store = await cookies();

  let visitorId = store.get(VISITOR_COOKIE)?.value;
  if (!visitorId || visitorId.length > 64) visitorId = crypto.randomUUID();

  const session = await getSession();
  const click = /^[A-Za-z0-9]{4,12}$/.test(code)
    ? await recordClick({ code, visitorId, path, source, viewerUserId: session?.userId ?? null }).catch(() => null)
    : null;

  const response = NextResponse.redirect(new URL(path, request.url));
  const yearly = { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" as const, httpOnly: true };
  response.cookies.set(VISITOR_COOKIE, visitorId, yearly);
  if (click) {
    const { attributionDays } = await getCommunitySettings();
    response.cookies.set(REF_COOKIE, click.id, { ...yearly, maxAge: attributionDays * 86_400 });
  }
  return response;
}
