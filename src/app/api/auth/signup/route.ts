import { z } from "zod";
import { customerBay, customerNotices } from "@/server/bays";
import { signup, applySessionCookie } from "@/server/session";
import { handle, ok, readJson } from "@/server/http";
import { guardSignup, noteSignupFailure, noteSignupSuccess } from "@/server/throttle";

export const dynamic = "force-dynamic";

const schema = z.object({
  firstName: z.string().min(1).max(40),
  lastName: z.string().min(1).max(40),
  phone: z.string().min(10).max(20),
  email: z.string().max(120).optional().default(""),
  plate: z.string().max(20).optional().default(""),
  planId: z.string().min(1),
  password: z.string().min(8).max(128),
  smsConsent: z.literal(true),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await readJson(request));
    await guardSignup(request);
    let result;
    try {
      result = await signup(body);
    } catch (error) {
      await noteSignupFailure(request);
      throw error;
    }
    await noteSignupSuccess(request);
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
