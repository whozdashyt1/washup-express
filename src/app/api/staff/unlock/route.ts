import { z } from "zod";
import { ApiError } from "@/server/errors";
import { handle, ok, readJson } from "@/server/http";
import { applyBoothCookie, boothToken, codesMatch, staffSessionToken } from "@/server/staffAuth";
import { guardGuess, noteGuessFailure, noteGuessSuccess } from "@/server/throttle";

export const dynamic = "force-dynamic";

const schema = z.object({
  code: z.string().trim().min(16).max(200),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    await guardGuess("booth", request, 5);
    const secret = boothToken();
    if (!secret) throw new ApiError(503, "BOOTH_UNCONFIGURED");
    if (!codesMatch(body.code, secret)) {
      await noteGuessFailure("booth", request, 5);
      throw new ApiError(401, "STAFF_LOCKED");
    }
    await noteGuessSuccess("booth", request);
    return applyBoothCookie(ok({ ok: true }), request, staffSessionToken(secret));
  } catch (error) {
    return handle(async () => {
      throw error;
    });
  }
}
