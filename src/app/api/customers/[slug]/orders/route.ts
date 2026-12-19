import { z } from "zod";
import { ALERTS, SCENTS, SUPPLIES } from "@/lib/constants";
import { DETAIL_ADDONS, DETAIL_BUNDLES } from "@/lib/detailMenu";
import { placeOrder } from "@/server/orders";
import { readJson, withViewer } from "@/server/http";

export const dynamic = "force-dynamic";

const profile = {
  isParked: z.boolean(),
  selectedBay: z.number().int().min(1).max(12),
  vehicleMake: z.string().max(80).optional(),
  vehicleColor: z.string().max(40).optional(),
  fragranceScent: z.enum(SCENTS).optional(),
};

const bundleIds = DETAIL_BUNDLES.map((item) => item.id) as [string, ...string[]];
const addonIds = DETAIL_ADDONS.map((item) => item.id) as [string, ...string[]];

const schema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("supply"), supplyId: z.enum(SUPPLIES), ...profile }),
  z.object({ type: z.literal("alert"), issue: z.enum(ALERTS), ...profile }),
  z.object({
    type: z.literal("detail"),
    bundleId: z.enum(bundleIds).optional(),
    addonIds: z.array(z.enum(addonIds)).max(8).optional(),
    ...profile,
  }),
]);

type Ctx = { params: Promise<{ slug: string }> };

export function POST(request: Request, ctx: Ctx) {
  return withViewer(request, async (owner) => {
    const { slug } = await ctx.params;
    const body = schema.parse(await readJson(request));
    return placeOrder(owner, slug, body);
  });
}
