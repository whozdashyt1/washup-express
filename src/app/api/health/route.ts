import { LOCATION } from "@/lib/constants";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => ({ ok: true, service: "washup-express", location: LOCATION }));
}
