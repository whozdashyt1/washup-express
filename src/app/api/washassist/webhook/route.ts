import { z } from "zod";
import { requireIdentity } from "../../../../../cursor/identity";
import { recordSync, simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["visit", "renewal", "referral", "sync"]),
  customerSlug: z.string().min(1).optional(),
  plate: z.string().min(2).max(12).optional(),
  message: z.string().max(240).optional(),
});

export async function POST(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const body = schema.parse(await readJson(request));
    const input = { owner: identity.sub, customerSlug: body.customerSlug, plate: body.plate, source: "webhook", message: body.message };
    if (body.type === "visit") return simulateVisit(input);
    if (body.type === "renewal") return simulateRenewal(input);
    if (body.type === "referral") return simulateReferral(input);
    return recordSync(input);
  });
}
