import { getCustomer } from "@/server/customers";
import { withViewer } from "@/server/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

export function GET(request: Request, ctx: Ctx) {
  return withViewer(request, async (owner) => {
    const { slug } = await ctx.params;
    const customer = await getCustomer(owner, slug);
    return { vouchers: customer.vouchers };
  });
}
