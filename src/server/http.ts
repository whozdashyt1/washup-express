import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { ApiError } from "./errors";

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export async function readJson(request: Request): Promise<unknown> {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

export async function handle(fn: () => Promise<unknown>, status = 200) {
  try {
    return ok(await fn(), status);
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json({ error: "INVALID", details: error.flatten() }, { status: 400 });
    }
    if (error instanceof ApiError) {
      return NextResponse.json({ error: error.code, missing: error.missing ?? null }, { status: error.status });
    }
    console.error(error);
    return NextResponse.json({ error: "INTERNAL" }, { status: 500 });
  }
}
