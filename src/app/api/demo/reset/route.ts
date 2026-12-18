import { requireIdentity } from "../../../../../cursor/identity";
import { seed } from "@/server/seed";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return handle(() => seed(identity.sub));
}
