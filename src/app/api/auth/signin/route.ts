import { z } from "zod";
import { customerBay, customerNotices } from "@/server/bays";
import { applySessionCookie, signin } from "@/server/session";
import { ApiError } from "@/server/errors";
import { handle, ok, readJson } from "@/server/http";
import { guardGuess, noteGuessFailure, noteGuessSuccess } from "@/server/throttle";

export const dynamic = "force-dynamic";

const schema = z.object({
  contact: z.string().min(3).max(120),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    let result;
    try {
      result = await signin(body.contact, body.password);
    } catch (error) {
      if (error instanceof ApiError && error.code === "AUTH_FAILED") {
        await guardGuess("signin", request);
        await noteGuessFailure("signin", request);
      }
      throw error;
    }
    await noteGuessSuccess("signin", request);
    return applySessionCookie(
      ok({ customer: result.customer, bay: await customerBay(result.customerId), notices: await customerNotices(result.customerId) }),
      request,
      result.token,
    );
  } catch (error) {
    return handle(async () => {
      throw error;
    });
  }
}
