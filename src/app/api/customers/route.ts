import { listCustomers } from "@/server/customers";
import { withViewer } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withViewer(request, async (owner) => ({ customers: await listCustomers(owner) }));
}
