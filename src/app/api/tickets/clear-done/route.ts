import { clearDoneTickets } from "@/server/tickets";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function POST() {
  return handle(() => clearDoneTickets());
}
