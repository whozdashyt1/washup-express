import { z } from "zod";
import { SAVE_REASONS } from "@/lib/constants";
import { acceptRetention, confirmCancellation, declineRetention, startRetention } from "@/server/retention";
import { readJson, withViewer } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), reason: z.enum(SAVE_REASONS) }),
  z.object({ action: z.literal("decline"), sessionId: z.string().min(1) }),
  z.object({ action: z.literal("accept"), sessionId: z.string().min(1), newPlate: z.string().max(12).optional() }),
  z.object({ action: z.literal("confirm-cancel"), sessionId: z.string().min(1) }),
]);

type Ctx = { params: Promise<{ slug: string }> };

export function POST(request: Request, ctx: Ctx) {
  return withViewer(request, async (owner) => {
    const { slug } = await ctx.params;
    const body = schema.parse(await readJson(request));
    if (body.action === "start") return startRetention(owner, slug, body.reason);
    if (body.action === "decline") return declineRetention(owner, slug, body.sessionId);
    if (body.action === "accept") return acceptRetention(owner, slug, body.sessionId, body.newPlate);
    return confirmCancellation(owner, slug, body.sessionId);
  });
}
