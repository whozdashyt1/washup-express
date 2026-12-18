import { requireIdentity } from "../../../../../../cursor/identity";
import { dollarsFromCents, formatWholeOrMoney } from "@/lib/constants";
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
