import { z } from "zod";
import { simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { handle, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["visit", "renewal", "referral"]),
  customerSlug: z.string().min(1),
});

export function POST(request: Request) {
  return handle(async () => {
    const body = schema.parse(await readJson(request));
    const input = { customerSlug: body.customerSlug, source: "simulation" };
    if (body.type === "visit") return simulateVisit(input);
    if (body.type === "renewal") return simulateRenewal(input);
    return simulateReferral(input);
  });
}
