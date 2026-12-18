import { z } from "zod";
import { clockIn, findStaffByCode } from "@/server/bays";
import { ApiError } from "@/server/errors";
import { handle, ok, readJson } from "@/server/http";
import { applyShiftCookie, boothToken, shiftToken } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().min(1).max(80) });

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    const secret = boothToken();
    if (!secret) throw new ApiError(401, "STAFF_LOCKED");
    const staff = await findStaffByCode(body.code);
    if (!staff) throw new ApiError(401, "STAFF_LOCKED");
    await clockIn(String(staff.id));
    const shift = { id: String(staff.id), name: String(staff.name), role: String(staff.role) };
    return applyShiftCookie(ok({ shift }), request, shiftToken(shift.id, secret));
  } catch (error) {
    return handle(async () => {
      throw error;
    });
  }
}
