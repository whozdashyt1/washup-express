import { applySessionCookie, signout } from "@/server/session";
import { ok } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  await signout(request);
  return applySessionCookie(ok({ ok: true }), request, null);
}
