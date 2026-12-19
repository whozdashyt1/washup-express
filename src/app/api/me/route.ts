import { z } from "zod";
import { SCENTS } from "@/lib/constants";
import { customerBay, customerNotices } from "@/server/bays";
import { updateProfile } from "@/server/customers";
import { ApiError } from "@/server/errors";
import { handle, ok, readJson } from "@/server/http";
import { currentCustomer, sessionRow } from "@/server/session";

export const dynamic = "force-dynamic";

const patchSchema = z.object({
  isParked: z.boolean().optional(),
  selectedBay: z.number().int().min(1).max(12).optional(),
  vehicleMake: z.string().max(80).optional(),
  vehicleColor: z.string().max(40).optional(),
  fragranceScent: z.enum(SCENTS).optional(),
  firstName: z.string().min(1).max(40).optional(),
  lastName: z.string().min(1).max(40).optional(),
  phone: z.string().min(10).max(20).optional(),
  email: z.string().max(120).optional(),
  plate: z.string().max(20).optional(),
  smsConsent: z.boolean().optional(),
});

export async function GET(request: Request) {
  const customer = await currentCustomer(request);
  const row = await sessionRow(request);
  if (!row) return ok({ customer: null, bay: null, notices: [] });
  return ok({
    customer,
    bay: await customerBay(String(row.id)),
    notices: await customerNotices(String(row.id)),
  });
}

export function PATCH(request: Request) {
  return handle(async () => {
    const row = await sessionRow(request);
    if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
    const body = patchSchema.parse(await readJson(request));
    return { customer: await updateProfile(String(row.owner_sub), String(row.persona || "self"), body) };
  });
}
