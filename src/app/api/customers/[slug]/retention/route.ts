import { requireIdentity } from "../../../../../../cursor/identity";
import { z } from "zod";
import { SAVE_REASONS } from "@/lib/constants";
import { acceptRetention, confirmCancellation, declineRetention, startRetention } from "@/server/retention";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), reason: z.enum(SAVE_REASONS) }),
  z.object({ action: z.literal("decline"), sessionId: z.string().min(1) }),
  z.object({ action: z.literal("accept"), sessionId: z.string().min(1), newPlate: z.string().max(12).optional() }),
  z.object({ action: z.literal("confirm-cancel"), sessionId: z.string().min(1) }),
]);

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { slug } = await ctx.params;
    const body = schema.parse(await readJson(request));
    if (body.action === "start") return startRetention(identity.sub, slug, body.reason);
    if (body.action === "decline") return declineRetention(identity.sub, slug, body.sessionId);
    if (body.action === "accept") return acceptRetention(identity.sub, slug, body.sessionId, body.newPlate);
    return confirmCancellation(identity.sub, slug, body.sessionId);
  });
}
