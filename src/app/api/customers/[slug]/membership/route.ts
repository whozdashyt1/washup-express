import { dollarsFromCents, formatWholeOrMoney } from "@/lib/constants";
import { getCustomer } from "@/server/customers";
import { withViewer } from "@/server/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

export function GET(request: Request, ctx: Ctx) {
  return withViewer(request, async (owner) => {
    const { slug } = await ctx.params;
    const customer = await getCustomer(owner, slug);
    const total = customer.monthlyWashes * dollarsFromCents(customer.singleWashPriceCents);
    return {
      membership: {
        status: customer.membershipStatus,
        tier: customer.tier,
        planName: customer.planName,
        planPrice: dollarsFromCents(customer.planPriceCents),
        singleWashPrice: dollarsFromCents(customer.singleWashPriceCents),
        monthlyWashes: customer.monthlyWashes,
        totalSingleWashValue: formatWholeOrMoney(total),
        annualOffers: customer.annualOffers,
        lastRetentionNote: customer.lastRetentionNote,
      },
    };
  });
}
