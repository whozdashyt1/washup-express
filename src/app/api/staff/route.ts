import { listStaff } from "@/server/tickets";
import { withViewer } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withViewer(request, async () => ({ staff: await listStaff() }));
}
