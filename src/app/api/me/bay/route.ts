import { z } from "zod";
import { checkIn, customerBay, customerLeave, customerNotices } from "@/server/bays";
import { ApiError } from "@/server/errors";
import { handle, readJson } from "@/server/http";
import { sessionRow } from "@/server/session";

export const dynamic = "force-dynamic";

const schema = z.object({
  action: z.enum(["check-in", "leave"]),
  bay: z.number().int().min(1).max(12).optional(),
});

async function customerId(request: Request): Promise<string> {
  const row = await sessionRow(request);
  if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
  return String(row.id);
}

export function POST(request: Request) {
  return handle(async () => {
    const id = await customerId(request);
    const body = schema.parse(await readJson(request));
    if (body.action === "leave") await customerLeave(id);
    else {
      if (!body.bay) throw new ApiError(400, "NEED_BAY");
      await checkIn(id, body.bay);
    }
    return { bay: await customerBay(id), notices: await customerNotices(id) };
  });
}
