import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { requireIdentity } from "../cursor/identity";

export async function middleware(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/health") return NextResponse.next();
  const identity = await requireIdentity(request);
  if (identity instanceof Response) return identity;
  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
