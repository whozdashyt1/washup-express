import { z } from "zod";
import { departByPlate } from "@/server/bays";
import { ApiError } from "@/server/errors";
import { handle, readJson } from "@/server/http";
import { recordSync, simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { codesMatch, webhookToken } from "@/server/staffAuth";
import { guardGuess, noteGuessFailure, noteGuessSuccess } from "@/server/throttle";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["visit", "renewal", "referral", "sync", "depart"]),
  customerSlug: z.string().min(1).optional(),
  plate: z.string().min(2).max(12).optional(),
  message: z.string().max(240).optional(),
});

function bearer(request: Request): string {
  const header = request.headers.get("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  return match?.[1]?.trim() ?? "";
}

export function POST(request: Request) {
  return handle(async () => {
    const secret = webhookToken();
    if (!secret) throw new ApiError(503, "WEBHOOK_UNCONFIGURED");
    await guardGuess("webhook", request, 5);
    const presented = bearer(request);
    if (!presented || !codesMatch(presented, secret)) {
      await noteGuessFailure("webhook", request, 5);
      throw new ApiError(401, "WEBHOOK_LOCKED");
    }
    await noteGuessSuccess("webhook", request);
    const body = schema.parse(await readJson(request));
    const input = { customerSlug: body.customerSlug, plate: body.plate, source: "webhook", message: body.message };
    if (body.type === "depart") {
      if (!body.plate) return { message: "Departure needs a plate." };
      const session = await departByPlate(body.plate);
      return { message: session ? `Customer in bay ${String(session.bay)} left. Clean the bay and check loaned items.` : "No active bay for that plate.", sessionId: session ? String(session.id) : null };
    }
    if (body.type === "visit") return simulateVisit(input);
    if (body.type === "renewal") return simulateRenewal(input);
    if (body.type === "referral") return simulateReferral(input);
    return recordSync(input);
  });
}
