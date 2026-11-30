import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import type { Role } from "@/lib/constants";

// Checagem otimista por perfil. A checagem definitiva é feita de novo
// no servidor (requireUser) em cada página e Server Action.
const RULES: Array<{ prefix: string; roles: Role[] }> = [
  { prefix: "/admin", roles: ["ADMIN"] },
  { prefix: "/proprietario", roles: ["OWNER", "ADMIN"] },
  { prefix: "/minhas-viagens", roles: ["GUEST", "OWNER", "ADMIN"] },
  { prefix: "/favoritos", roles: ["GUEST", "OWNER", "ADMIN"] },
  { prefix: "/minha-assinatura", roles: ["GUEST", "OWNER", "ADMIN"] },
  { prefix: "/minha-comunidade", roles: ["GUEST", "OWNER", "ADMIN"] },
];

export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const rule = RULES.find((r) => pathname === r.prefix || pathname.startsWith(`${r.prefix}/`));
  if (!rule) return NextResponse.next();

  const session = await verifySession(request.cookies.get(SESSION_COOKIE)?.value);
  if (!session) {
    const url = new URL("/entrar", request.url);
    url.searchParams.set("next", pathname + search);
    return NextResponse.redirect(url);
  }
  if (!rule.roles.includes(session.role)) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/proprietario/:path*",
    "/minhas-viagens/:path*",
    "/favoritos/:path*",
    "/minha-assinatura/:path*",
    "/minha-comunidade/:path*",
  ],
};
