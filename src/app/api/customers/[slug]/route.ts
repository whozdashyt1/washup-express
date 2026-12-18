import { requireIdentity } from "../../../../../cursor/identity";
import { z } from "zod";
import { SCENTS } from "@/lib/constants";
import { getCustomer, updateProfile } from "@/server/customers";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  isParked: z.boolean().optional(),
  selectedBay: z.number().int().min(1).max(12).optional(),
  vehicleMake: z.string().max(80).optional(),
  vehicleColor: z.string().max(40).optional(),
  fragranceScent: z.enum(SCENTS).optional(),
});

type Ctx = { params: Promise<{ slug: string }> };

export async function GET(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { slug } = await ctx.params;
    return { customer: await getCustomer(identity.sub, slug) };
  });
}

export async function PATCH(request: Request, ctx: Ctx) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const { slug } = await ctx.params;
    const body = patchSchema.parse(await readJson(request));
    return { customer: await updateProfile(identity.sub, slug, body) };
  });
}
