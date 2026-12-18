import { z } from "zod";
import { updateTicket } from "@/server/tickets";
import { readJson } from "@/server/http";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

const schema = z.object({
  status: z.enum(["IN_PROGRESS", "DONE"]).optional(),
  assigneeId: z.string().min(1).optional(),
});

type Ctx = { params: Promise<{ publicId: string }> };

export function PATCH(request: Request, ctx: Ctx) {
  return withStaff(request, async () => {
    const { publicId } = await ctx.params;
    const body = schema.parse(await readJson(request));
    return { ticket: await updateTicket(publicId, body) };
  });
}
