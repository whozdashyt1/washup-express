import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { sql } from "./db";
import { ApiError } from "./errors";
import { handle } from "./http";

const COOKIE = "washup_booth";
const SHIFT = "washup_shift";

export const BOOTH_CODE_MIN = 16;

/** Normalize a pasted or stored booth secret without leaking its shape. */
export function normalizeBoothInput(value: string | undefined | null): string {
  return (value ?? "")
    .replace(/^\uFEFF/, "")
    .replace(/[\u200B-\u200D\uFEFF]/g, "")
    .replace(/[\r\n\t]+/g, "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .trim();
}

function configuredBoothSecret(value: string | undefined | null): string {
  const cleaned = normalizeBoothInput(value);
  return cleaned.length >= BOOTH_CODE_MIN ? cleaned : "";
}

export function boothToken(): string {
  return configuredBoothSecret(process.env.WASHUP_BOOTH_TOKEN);
}

export function matchBoothCode(input: string): string | null {
  const secret = boothToken();
  if (!secret) return null;
  const code = normalizeBoothInput(input);
  if (!code || !codesMatch(code, secret)) return null;
  return secret;
}

export function webhookToken(): string {
  return configuredBoothSecret(process.env.WASHUP_WEBHOOK_TOKEN);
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

function readNamedCookie(request: Request, cookieName: string): string | undefined {
  const header = request.headers.get("cookie");
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const [name, ...rest] = part.trim().split("=");
    if (name === cookieName) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

function readCookie(request: Request): string | undefined {
  return readNamedCookie(request, COOKIE);
}

function secureCookie(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return new URL(request.url).protocol === "https:";
}

function asNextResponse(response: Response): NextResponse {
  return response instanceof NextResponse ? response : new NextResponse(response.body, response);
}

function writeAuthCookie(response: Response, request: Request, name: string, token: string | null, maxAgeSeconds: number): NextResponse {
  const next = asNextResponse(response);
  const secure = secureCookie(request);
  if (!token) {
    next.cookies.set(name, "", { path: "/", httpOnly: true, sameSite: "lax", secure, maxAge: 0 });
    return next;
  }
  next.cookies.set(name, token, {
    path: "/",
    httpOnly: true,
    sameSite: "lax",
    secure,
    maxAge: maxAgeSeconds,
  });
  return next;
}

export function applyBoothCookie(response: Response, request: Request, token: string | null): Response {
  return writeAuthCookie(response, request, COOKIE, token, 60 * 60 * 12);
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

export function shiftToken(staffId: string, secret: string, now = Date.now()): string {
  const exp = now + 12 * 60 * 60 * 1000;
  const payload = `${staffId}.${exp}`;
  return `${payload}.${mac(payload, secret)}`;
}

export function shiftStaffId(token: string, secret: string, now = Date.now()): string | null {
  const parts = token.split(".");
  if (parts.length < 3 || !secret) return null;
  const sig = parts.pop() ?? "";
  const expRaw = parts.pop() ?? "";
  const staffId = parts.join(".");
  const exp = Number(expRaw);
  if (!staffId || !Number.isFinite(exp) || exp < now) return null;
  const payload = `${staffId}.${expRaw}`;
  const expected = mac(payload, secret);
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return null;
  return timingSafeEqual(a, b) ? staffId : null;
}

export function applyShiftCookie(response: Response, request: Request, token: string | null): Response {
  return writeAuthCookie(response, request, SHIFT, token, 60 * 60 * 12);
}

export async function clockedStaffId(request: Request): Promise<string | null> {
  const secret = boothToken();
  const token = readNamedCookie(request, SHIFT);
  if (!secret || !token) return null;
  const staffId = shiftStaffId(token, secret);
  if (!staffId) return null;
  const rows = await sql<{ id: string }>(
    "select id from staff_members where id = $1 and active = true and clocked_in_at is not null",
    [staffId],
  );
  return rows[0] ? String(rows[0].id) : null;
}

export async function assertFloor(request: Request): Promise<{ manager: boolean; staffId: string | null }> {
  const secret = boothToken();
  if (!secret) throw new ApiError(401, "STAFF_LOCKED");
  const booth = readCookie(request);
  if (booth && staffSessionValid(booth, secret)) return { manager: true, staffId: await clockedStaffId(request) };
  const staffId = await clockedStaffId(request);
  if (!staffId) throw new ApiError(401, "STAFF_LOCKED");
  return { manager: false, staffId };
}

export function withFloor(request: Request, fn: (floor: { manager: boolean; staffId: string | null }) => Promise<unknown>) {
  return handle(async () => fn(await assertFloor(request)));
}
