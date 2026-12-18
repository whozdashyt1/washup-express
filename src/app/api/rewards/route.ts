import { REWARDS } from "@/lib/constants";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => ({ rewards: REWARDS }));
}
