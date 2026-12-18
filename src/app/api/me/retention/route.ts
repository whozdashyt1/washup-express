import { z } from "zod";
import { SAVE_REASONS } from "@/lib/constants";
import { ApiError } from "@/server/errors";
import { acceptRetention, confirmCancellation, declineRetention, startRetention } from "@/server/retention";
import { handle, readJson } from "@/server/http";
import { sessionRow } from "@/server/session";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), reason: z.enum(SAVE_REASONS) }),
  z.object({ action: z.literal("decline"), sessionId: z.string().min(1) }),
  z.object({ action: z.literal("accept"), sessionId: z.string().min(1), newPlate: z.string().max(12).optional() }),
  z.object({ action: z.literal("confirm-cancel"), sessionId: z.string().min(1) }),
]);

export function POST(request: Request) {
  return handle(async () => {
    const row = await sessionRow(request);
    if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
    const owner = String(row.owner_sub);
    const persona = String(row.persona || "self");
    const body = schema.parse(await readJson(request));
    if (body.action === "start") return startRetention(owner, persona, body.reason);
    if (body.action === "decline") return declineRetention(owner, persona, body.sessionId);
    if (body.action === "accept") return acceptRetention(owner, persona, body.sessionId, body.newPlate);
    return confirmCancellation(owner, persona, body.sessionId);
  });
}
