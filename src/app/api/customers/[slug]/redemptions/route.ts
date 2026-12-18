import { requireIdentity } from "../../../../../../cursor/identity";
import { z } from "zod";
import { redeemReward } from "@/server/orders";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  rewardId: z.enum(["fragrance", "hand-dry", "rims", "ultimate"]),
});

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { slug } = await ctx.params;
    const body = schema.parse(await readJson(request));
    return { customer: await redeemReward(identity.sub, slug, body.rewardId) };
  });
}
