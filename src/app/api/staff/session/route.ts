import { handle, ok } from "@/server/http";
import { applyBoothCookie, assertStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handle(async () => {
    assertStaff(request);
    return { ok: true };
  });
}

export function DELETE(request: Request) {
  return applyBoothCookie(ok({ ok: true }), request, null);
}
