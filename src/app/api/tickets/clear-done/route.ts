import { clearDoneTickets } from "@/server/tickets";
import { withStaff } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return withStaff(request, () => clearDoneTickets());
}
