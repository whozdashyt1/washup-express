import { z } from "zod";
import { customerBay, leaveTip } from "@/server/bays";
import { ApiError } from "@/server/errors";
import { handle, readJson } from "@/server/http";
import { sessionRow } from "@/server/session";

export const dynamic = "force-dynamic";

const schema = z.object({ amountCents: z.number().int().min(100).max(10000) });

export function POST(request: Request) {
  return handle(async () => {
    const row = await sessionRow(request);
    if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
    const body = schema.parse(await readJson(request));
    await leaveTip(String(row.id), body.amountCents);
    return { bay: await customerBay(String(row.id)) };
  });
}
