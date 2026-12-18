import { z } from "zod";
import { ApiError } from "@/server/errors";
import { handle, ok, readJson } from "@/server/http";
import { applyBoothCookie, boothToken, codesMatch, staffSessionToken } from "@/server/staffAuth";
import { guardGuess, noteGuessFailure, noteGuessSuccess } from "@/server/throttle";

export const dynamic = "force-dynamic";

const schema = z.object({
  code: z.string().min(1).max(200),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    await guardGuess("booth", request);
    const secret = boothToken();
    if (!secret || !codesMatch(body.code, secret)) {
      await noteGuessFailure("booth", request);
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
