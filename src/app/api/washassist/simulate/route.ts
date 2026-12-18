import { z } from "zod";
import { requireIdentity } from "../../../../../cursor/identity";
import { simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["visit", "renewal", "referral"]),
  customerSlug: z.string().min(1),
});

export async function POST(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const body = schema.parse(await readJson(request));
    const input = { owner: identity.sub, customerSlug: body.customerSlug, source: "simulation" };
    if (body.type === "visit") return simulateVisit(input);
    if (body.type === "renewal") return simulateRenewal(input);
    return simulateReferral(input);
  });
}
