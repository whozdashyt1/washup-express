import { z } from "zod";
import { simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { readJson } from "@/server/http";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["visit", "renewal", "referral"]),
  plate: z.string().min(2).max(12),
});

export function POST(request: Request) {
  return withStaff(request, async () => {
    const body = schema.parse(await readJson(request));
    const input = { plate: body.plate, source: "simulation" };
    if (body.type === "visit") return simulateVisit(input);
    if (body.type === "renewal") return simulateRenewal(input);
    return simulateReferral(input);
  });
}
