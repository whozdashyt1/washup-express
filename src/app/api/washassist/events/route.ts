import { listEvents } from "@/server/events";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handle(async () => {
    const limit = Number(new URL(request.url).searchParams.get("limit") || "30");
    return { events: await listEvents(Number.isFinite(limit) ? limit : 30) };
  });
}
