import { requireIdentity } from "../../../../../cursor/identity";
import { z } from "zod";
import { updateTicket } from "@/server/tickets";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["IN_PROGRESS", "DONE"]).optional(),
  assigneeId: z.string().min(1).optional(),
});

type Ctx = { params: Promise<{ publicId: string }> };

export async function PATCH(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { publicId } = await ctx.params;
    const body = schema.parse(await readJson(request));
    return { ticket: await updateTicket(identity.sub, publicId, body) };
  });
}
