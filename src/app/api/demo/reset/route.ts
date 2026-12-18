import { seed } from "@/server/seed";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function POST() {
  return handle(() => seed());
}
