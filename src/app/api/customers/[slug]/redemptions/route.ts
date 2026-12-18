import { z } from "zod";
import { redeemReward } from "@/server/orders";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  rewardId: z.enum(["fragrance", "hand-dry", "rims", "ultimate"]),
});

type Ctx = { params: Promise<{ slug: string }> };

export function POST(request: Request, ctx: Ctx) {
  return handle(async () => {
    const { slug } = await ctx.params;
    const body = schema.parse(await readJson(request));
    return { customer: await redeemReward(slug, body.rewardId) };
  });
}
