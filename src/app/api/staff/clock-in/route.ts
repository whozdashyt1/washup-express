import { z } from "zod";
import { clockIn, findStaffByCode } from "@/server/bays";
import { ApiError } from "@/server/errors";
import { handle, ok, readJson } from "@/server/http";
import { applyShiftCookie, boothToken, shiftToken } from "@/server/staffAuth";
import { guardGuess, noteGuessFailure, noteGuessSuccess } from "@/server/throttle";

export const dynamic = "force-dynamic";

const schema = z.object({ code: z.string().trim().min(1).max(80) });

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    if (body.code.length < 12) throw new ApiError(400, "NEED_CODE");
    const secret = boothToken();
    if (!secret) throw new ApiError(503, "BOOTH_UNCONFIGURED");
    const staff = await findStaffByCode(body.code);
    if (!staff) {
      await guardGuess("clock-in", request);
      await noteGuessFailure("clock-in", request);
      throw new ApiError(401, "STAFF_LOCKED");
    }
    await noteGuessSuccess("clock-in", request);
    await clockIn(String(staff.id));
    const shift = { id: String(staff.id), name: String(staff.name), role: String(staff.role) };
    return applyShiftCookie(ok({ shift }), request, shiftToken(shift.id, secret));
  } catch (error) {
    return handle(async () => {
      throw error;
    });
  }
}
