import { multiplier } from "@/lib/constants";
import { getCustomer } from "@/server/customers";
import { withViewer } from "@/server/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

export function GET(request: Request, ctx: Ctx) {
  return withViewer(request, async (owner) => {
    const { slug } = await ctx.params;
    const customer = await getCustomer(owner, slug);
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
