import { listEvents } from "@/server/events";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withStaff(request, async () => {
    const limit = Number(new URL(request.url).searchParams.get("limit") || "30");
    return { events: await listEvents(Number.isFinite(limit) ? limit : 30) };
  });
}
