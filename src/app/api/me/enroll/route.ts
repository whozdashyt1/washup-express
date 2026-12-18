import { z } from "zod";
import { enrollCustomer } from "@/server/customers";
import { ApiError } from "@/server/errors";
import { handle, readJson } from "@/server/http";
import { sessionRow } from "@/server/session";

export const dynamic = "force-dynamic";

const schema = z.object({
  phone: z.string().min(7).max(20),
  plate: z.string().min(2).max(12),
});

export function POST(request: Request) {
  return handle(async () => {
    const row = await sessionRow(request);
    if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
    const body = schema.parse(await readJson(request));
    return { customer: await enrollCustomer(String(row.owner_sub), String(row.persona || "self"), body) };
  });
}
