import { z } from "zod";
import { ALERTS, SCENTS, SUPPLIES } from "@/lib/constants";
import { DETAIL_ADDONS, DETAIL_BUNDLES } from "@/lib/detailMenu";
import { ApiError } from "@/server/errors";
import { placeOrder } from "@/server/orders";
import { handle, readJson } from "@/server/http";
import { sessionRow } from "@/server/session";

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

export function POST(request: Request) {
  return handle(async () => {
    const row = await sessionRow(request);
    if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
    const body = schema.parse(await readJson(request));
    return placeOrder(String(row.owner_sub), String(row.persona || "self"), body);
  });
}
