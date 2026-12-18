import { requireIdentity } from "../../../../../cursor/identity";
import { clearDoneTickets } from "@/server/tickets";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(() => clearDoneTickets(identity.sub));
}
