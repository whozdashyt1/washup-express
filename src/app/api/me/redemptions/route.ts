import { z } from "zod";
import { ApiError } from "@/server/errors";
import { redeemReward } from "@/server/orders";
import { handle, readJson } from "@/server/http";
import { sessionRow } from "@/server/session";

export const dynamic = "force-dynamic";

const schema = z.object({
  rewardId: z.enum(["fragrance", "hand-dry", "rims", "ultimate"]),
});

export function POST(request: Request) {
  return handle(async () => {
    const row = await sessionRow(request);
    if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
    const body = schema.parse(await readJson(request));
    return { customer: await redeemReward(String(row.owner_sub), String(row.persona || "self"), body.rewardId) };
  });
}
