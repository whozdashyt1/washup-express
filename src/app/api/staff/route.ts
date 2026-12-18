import { listStaff } from "@/server/tickets";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => ({ staff: await listStaff() }));
}
