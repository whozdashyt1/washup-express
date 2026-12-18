import { requireIdentity } from "../../../../../../cursor/identity";
import { z } from "zod";
import { enrollCustomer } from "@/server/customers";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  phone: z.string().min(7).max(20),
  plate: z.string().min(2).max(12),
});

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { slug } = await ctx.params;
    const body = schema.parse(await readJson(request));
    return { customer: await enrollCustomer(identity.sub, slug, body) };
  });
}
