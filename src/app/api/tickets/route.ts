import { listTickets } from "@/server/tickets";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withStaff(request, async () => {
    const url = new URL(request.url);
    return listTickets({
      status: url.searchParams.get("status"),
      kind: url.searchParams.get("kind"),
      customerSlug: url.searchParams.get("customer"),
    });
  });
}
