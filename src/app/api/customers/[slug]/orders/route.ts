import { requireIdentity } from "../../../../../../cursor/identity";
import { z } from "zod";
import { ALERTS, DETAILS, SCENTS, SUPPLIES } from "@/lib/constants";
import { placeOrder } from "@/server/orders";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const profile = {
  isParked: z.boolean(),
  selectedBay: z.number().int().min(1).max(12),
  vehicleMake: z.string().max(80).optional(),
  vehicleColor: z.string().max(40).optional(),
  fragranceScent: z.enum(SCENTS).optional(),
};

const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("supply"), supplyId: z.enum(SUPPLIES), ...profile }),
  z.object({ type: z.literal("alert"), issue: z.enum(ALERTS), ...profile }),
  z.object({ type: z.literal("detail"), serviceId: z.enum([DETAILS[0].id, DETAILS[1].id, DETAILS[2].id, DETAILS[3].id]), ...profile }),
]);

type Ctx = { params: Promise<{ slug: string }> };

export async function POST(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { slug } = await ctx.params;
    const body = schema.parse(await readJson(request));
    return placeOrder(identity.sub, slug, body);
  });
}
