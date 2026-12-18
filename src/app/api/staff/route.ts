import { listStaff } from "@/server/tickets";
import { withFloor } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withFloor(request, async () => ({ staff: await listStaff() }));
}
