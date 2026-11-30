import { NextResponse, type NextRequest } from "next/server";
import { runCommunityMaintenance } from "@/lib/community/service";

// Rotina diária da Comunidade: libera comissões, vence bônus (com avisos de 30/7 dias)
// e promove Embaixadores. Chame por um agendador (cron) com:
//   curl -X POST -H "Authorization: Bearer $CRON_SECRET" https://seu-site/api/comunidade/rotina
// A mesma rotina também roda ao abrir os painéis da comunidade.

export async function POST(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const result = await runCommunityMaintenance();
  return NextResponse.json({ ok: true, ...result });
}
