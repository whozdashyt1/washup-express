import { requireIdentity } from "../../../../../cursor/identity";
import { listEvents } from "@/server/events";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const limit = Number(new URL(request.url).searchParams.get("limit") || "30");
    return { events: await listEvents(identity.sub, Number.isFinite(limit) ? limit : 30) };
  });
}
