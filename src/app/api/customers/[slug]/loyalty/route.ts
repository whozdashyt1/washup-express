import { requireIdentity } from "../../../../../../cursor/identity";
import { multiplier } from "@/lib/constants";
import { getCustomer } from "@/server/customers";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { slug } = await ctx.params;
    const customer = await getCustomer(identity.sub, slug);
    return {
      loyalty: {
        points: customer.points,
        tier: customer.tier,
        multiplier: multiplier(customer.tier),
        enrolled: customer.enrolled,
        dailyVisitAwarded: customer.dailyVisitAwarded,
        referralCode: customer.referralCode,
        ledger: customer.ledger,
      },
    };
  });
}
