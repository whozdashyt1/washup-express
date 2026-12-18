import { z } from "zod";
import { createStaffMember, floorSnapshot } from "@/server/bays";
import { readJson } from "@/server/http";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(2).max(80),
  role: z.string().max(80).optional().default("Bay Attendant"),
  code: z.string().trim().min(12).max(80),
});

export function GET(request: Request) {
  return withStaff(request, async () => floorSnapshot());
}

export function POST(request: Request) {
  return withStaff(request, async () => {
    const body = schema.parse(await readJson(request));
    await createStaffMember(body);
    return floorSnapshot();
  });
}
