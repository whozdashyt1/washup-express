import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { ApiError } from "./errors";
import { handle } from "./http";

const COOKIE = "washup_booth";

export function boothToken(): string {
  return process.env.WASHUP_BOOTH_TOKEN?.trim() ?? "";
}

function mac(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function staffSessionToken(secret: string, now = Date.now()): string {
  const exp = now + 12 * 60 * 60 * 1000;
  return `${exp}.${mac(String(exp), secret)}`;
}

export function staffSessionValid(token: string, secret: string, now = Date.now()): boolean {
  const dot = token.indexOf(".");
  if (dot <= 0 || !secret) return false;
  const payload = token.slice(0, dot);
  const sig = token.slice(dot + 1);
  const exp = Number(payload);
  if (!Number.isFinite(exp) || exp < now) return false;
  const expected = mac(payload, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export function codesMatch(input: string, expected: string): boolean {
  if (!expected) return false;
  const a = createHash("sha256").update(input).digest();
  const b = createHash("sha256").update(expected).digest();
  return timingSafeEqual(a, b);
}

function readCookie(request: Request): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === COOKIE) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

function secureCookie(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return new URL(request.url).protocol === "https:";
}

export function applyBoothCookie(response: Response, request: Request, token: string | null): Response {
  const secure = secureCookie(request);
  const value = token ?? "";
  const maxAge = token ? 60 * 60 * 12 : 0;
  response.headers.append(
    "set-cookie",
    `${COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`,
  );
  return response;
}

export function assertStaff(request: Request): void {
  const secret = boothToken();
  const token = readCookie(request);
  if (!secret || !token || !staffSessionValid(token, secret)) throw new ApiError(401, "STAFF_LOCKED");
}

export function withStaff(request: Request, fn: () => Promise<unknown>) {
  return handle(async () => {
    assertStaff(request);
    return fn();
  });
}
