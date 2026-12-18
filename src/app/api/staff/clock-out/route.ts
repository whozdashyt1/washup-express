import { clockOut } from "@/server/bays";
import { ok } from "@/server/http";
import { applyShiftCookie, clockedStaffId } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const staffId = await clockedStaffId(request);
  if (staffId) await clockOut(staffId);
  return applyShiftCookie(ok({ ok: true }), request, null);
}
