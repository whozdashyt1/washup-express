import { clearDoneTickets } from "@/server/tickets";
import { withFloor } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function POST(request: Request) {
  return withFloor(request, () => clearDoneTickets());
}
