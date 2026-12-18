import { listCustomers } from "@/server/customers";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => ({ customers: await listCustomers() }));
}
