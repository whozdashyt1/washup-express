import { z } from "zod";
import { ApiError } from "@/server/errors";
import { handle, ok, readJson } from "@/server/http";
import { applyBoothCookie, boothToken, matchBoothCode, normalizeBoothInput, staffSessionToken } from "@/server/staffAuth";
import { guardGuess, noteGuessFailure, noteGuessSuccess } from "@/server/throttle";

export const dynamic = "force-dynamic";

const schema = z.object({
  code: z.string().min(1).max(400),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    const presented = normalizeBoothInput(body.code);
    if (presented.length < 16) throw new ApiError(400, "NEED_BOOTH_CODE");
    await guardGuess("booth", request, 5);
    const secret = boothToken();
    if (!secret) throw new ApiError(503, "BOOTH_UNCONFIGURED");
    const matched = matchBoothCode(presented);
    if (!matched) {
      await noteGuessFailure("booth", request, 5);
      throw new ApiError(401, "STAFF_LOCKED");
    }
    await noteGuessSuccess("booth", request);
    return applyBoothCookie(ok({ ok: true }), request, staffSessionToken(matched));
  } catch (error) {
    return handle(async () => {
      throw error;
    });
  }
}
