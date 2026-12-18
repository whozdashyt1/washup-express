import { z } from "zod";
import { customerBay, customerNotices } from "@/server/bays";
import { applySessionCookie, signin } from "@/server/session";
import { handle, ok, readJson } from "@/server/http";

export const dynamic = "force-dynamic";

const schema = z.object({
  contact: z.string().min(3).max(120),
  password: z.string().min(1).max(128),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    const result = await signin(body.contact, body.password);
    return applySessionCookie(
      ok({ customer: result.customer, bay: await customerBay(result.customerId), notices: await customerNotices(result.customerId) }),
      request,
      result.token,
    );
  } catch (error) {
    return handle(async () => {
      throw error;
    });
  }
}
