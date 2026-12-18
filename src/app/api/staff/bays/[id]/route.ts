import { z } from "zod";
import { departSession, loanItem, reassignSession, saveChecklist } from "@/server/bays";
import { sql } from "@/server/db";
import { ApiError } from "@/server/errors";
import { readJson } from "@/server/http";
import { withFloor } from "@/server/staffAuth";
import type { Row } from "@/server/serialize";

export const dynamic = "force-dynamic";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("reassign"), staffId: z.string().min(1) }),
  z.object({ action: z.literal("depart") }),
  z.object({ action: z.literal("loan"), itemKey: z.string().min(1).max(40) }),
  z.object({
    action: z.literal("checklist"),
    items: z.array(z.object({ id: z.string().min(1), status: z.enum(["RETURNED", "MISSING"]), note: z.string().max(240).optional().default("") })),
  }),
]);

type Ctx = { params: Promise<{ id: string }> };

export function POST(request: Request, ctx: Ctx) {
  return withFloor(request, async () => {
    const { id } = await ctx.params;
    const body = schema.parse(await readJson(request));
    if (body.action === "reassign") await reassignSession(id, body.staffId);
    else if (body.action === "depart") await departSession(id);
    else if (body.action === "loan") {
      const rows = await sql<Row>("select customer_id, bay, status from bay_sessions where id = $1", [id]);
      if (!rows[0] || String(rows[0].status) !== "ACTIVE") throw new ApiError(400, "NEED_BAY");
      await loanItem(String(rows[0].customer_id), Number(rows[0].bay), body.itemKey);
    } else await saveChecklist(id, body.items);
    return { ok: true };
  });
}
