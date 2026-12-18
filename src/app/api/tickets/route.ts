import { listTickets } from "@/server/tickets";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return handle(async () => {
    const url = new URL(request.url);
    return listTickets({
      status: url.searchParams.get("status"),
      kind: url.searchParams.get("kind"),
      customerSlug: url.searchParams.get("customer"),
    });
  });
}
