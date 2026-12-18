import { listStaff } from "@/server/tickets";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withStaff(request, async () => ({ staff: await listStaff() }));
}
