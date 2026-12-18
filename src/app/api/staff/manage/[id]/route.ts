import { z } from "zod";
import { floorSnapshot, updateStaffMember } from "@/server/bays";
import { readJson } from "@/server/http";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(80).optional(),
  role: z.string().max(80).optional(),
  active: z.boolean().optional(),
  code: z.string().max(80).optional(),
});

type Ctx = { params: Promise<{ id: string }> };

export function PATCH(request: Request, ctx: Ctx) {
  return withStaff(request, async () => {
    const { id } = await ctx.params;
    const body = schema.parse(await readJson(request));
    await updateStaffMember(id, body);
    return floorSnapshot();
  });
}
