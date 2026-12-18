import { z } from "zod";
import { customerNotices, dismissNotice } from "@/server/bays";
import { ApiError } from "@/server/errors";
import { handle, readJson } from "@/server/http";
import { sessionRow } from "@/server/session";

export const dynamic = "force-dynamic";

const schema = z.object({ id: z.string().min(1) });

export function POST(request: Request) {
  return handle(async () => {
    const row = await sessionRow(request);
    if (!row) throw new ApiError(401, "NOT_SIGNED_IN");
    const body = schema.parse(await readJson(request));
    await dismissNotice(String(row.id), body.id);
    return { notices: await customerNotices(String(row.id)) };
  });
}
