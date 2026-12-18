import { z } from "zod";
import { departByPlate } from "@/server/bays";
import { recordSync, simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { readJson } from "@/server/http";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

const schema = z.object({
  type: z.enum(["visit", "renewal", "referral", "sync", "depart"]),
  customerSlug: z.string().min(1).optional(),
  plate: z.string().min(2).max(12).optional(),
  message: z.string().max(240).optional(),
});

export function POST(request: Request) {
  return withStaff(request, async () => {
    const body = schema.parse(await readJson(request));
    const input = { customerSlug: body.customerSlug, plate: body.plate, source: "webhook", message: body.message };
    if (body.type === "depart") {
      if (!body.plate) return { message: "Departure needs a plate." };
      const session = await departByPlate(body.plate);
      return { message: session ? `Customer in bay ${String(session.bay)} left. Clean the bay and check loaned items.` : "No active bay for that plate.", sessionId: session ? String(session.id) : null };
    }
    if (body.type === "visit") return simulateVisit(input);
    if (body.type === "renewal") return simulateRenewal(input);
    if (body.type === "referral") return simulateReferral(input);
    return recordSync(input);
  });
}
