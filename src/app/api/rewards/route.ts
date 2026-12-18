import { requireIdentity } from "../../../../cursor/identity";
import { REWARDS } from "@/lib/constants";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(async () => ({ rewards: REWARDS }));
}
