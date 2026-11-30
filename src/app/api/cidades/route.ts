import { NextResponse, type NextRequest } from "next/server";
import { searchMunicipios } from "@/lib/municipios";

// Autocompletar da cidade de origem: GET /api/cidades?q=belo
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").slice(0, 60);
  return NextResponse.json(searchMunicipios(q), { headers: { "Cache-Control": "public, max-age=86400" } });
}
