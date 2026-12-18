import { requireIdentity } from "../../../../cursor/identity";
import { listTickets } from "@/server/tickets";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => {
    const url = new URL(request.url);
    return listTickets(identity.sub, {
      status: url.searchParams.get("status"),
      kind: url.searchParams.get("kind"),
      customerSlug: url.searchParams.get("customer"),
    });
  });
}
