import { getCustomer } from "@/server/customers";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ slug: string }> };

export function GET(_request: Request, ctx: Ctx) {
  return handle(async () => {
    const { slug } = await ctx.params;
    const customer = await getCustomer(slug);
    return { vouchers: customer.vouchers };
  });
}
