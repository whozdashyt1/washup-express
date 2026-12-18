import { z } from "zod";
import { recordSync, simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { readJson } from "@/server/http";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["visit", "renewal", "referral", "sync"]),
  customerSlug: z.string().min(1).optional(),
  plate: z.string().min(2).max(12).optional(),
  message: z.string().max(240).optional(),
});

export function POST(request: Request) {
  return withStaff(request, async () => {
    const body = schema.parse(await readJson(request));
    const input = { customerSlug: body.customerSlug, plate: body.plate, source: "webhook", message: body.message };
    if (body.type === "visit") return simulateVisit(input);
    if (body.type === "renewal") return simulateRenewal(input);
    if (body.type === "referral") return simulateReferral(input);
    return recordSync(input);
  });
}
