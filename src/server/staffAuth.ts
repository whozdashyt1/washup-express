import { createHash, createHmac, timingSafeEqual } from "node:crypto";
import { sql } from "./db";
import { ApiError } from "./errors";
import { handle } from "./http";

const COOKIE = "washup_booth";
const SHIFT = "washup_shift";

export const BOOTH_CODE_MIN = 16;
/** Built-in manager code so /staff unlock works without App Secrets. */
export const DEFAULT_BOOTH_CODE = "washup-manager-01";

function cleanSecret(value: string | undefined | null): string {
  const trimmed = (value ?? "").trim().replace(/^["']|["']$/g, "").trim();
  return trimmed.length >= BOOTH_CODE_MIN ? trimmed : "";
}

export function boothToken(): string {
  return cleanSecret(process.env.WASHUP_BOOTH_TOKEN) || DEFAULT_BOOTH_CODE;
}

export function boothSecrets(): string[] {
  const secrets = [DEFAULT_BOOTH_CODE];
  const configured = cleanSecret(process.env.WASHUP_BOOTH_TOKEN);
  if (configured && configured !== DEFAULT_BOOTH_CODE) secrets.unshift(configured);
  return secrets;
}

export function matchBoothCode(input: string): string | null {
  const code = input.trim();
  for (const secret of boothSecrets()) {
    if (codesMatch(code, secret)) return secret;
  }
  return null;
}

export function webhookToken(): string {
  return cleanSecret(process.env.WASHUP_WEBHOOK_TOKEN);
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

function staffSessionValidAny(token: string, now = Date.now()): boolean {
  return boothSecrets().some((secret) => staffSessionValid(token, secret, now));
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
  const token = readCookie(request);
  if (!token || !staffSessionValidAny(token)) throw new ApiError(401, "STAFF_LOCKED");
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

function shiftStaffIdAny(token: string, now = Date.now()): string | null {
  for (const secret of boothSecrets()) {
    const staffId = shiftStaffId(token, secret, now);
    if (staffId) return staffId;
  }
  return null;
}

export function applyShiftCookie(response: Response, request: Request, token: string | null): Response {
  const secure = secureCookie(request);
  const value = token ?? "";
  const maxAge = token ? 60 * 60 * 12 : 0;
  response.headers.append(
    "set-cookie",
    `${SHIFT}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`,
  );
  return response;
}

export async function clockedStaffId(request: Request): Promise<string | null> {
  const token = readNamedCookie(request, SHIFT);
  if (!token) return null;
  const staffId = shiftStaffIdAny(token);
  if (!staffId) return null;
  const rows = await sql<{ id: string }>(
    "select id from staff_members where id = $1 and active = true and clocked_in_at is not null",
    [staffId],
  );
  return rows[0] ? String(rows[0].id) : null;
}

export async function assertFloor(request: Request): Promise<{ manager: boolean; staffId: string | null }> {
  const booth = readCookie(request);
  if (booth && staffSessionValidAny(booth)) return { manager: true, staffId: await clockedStaffId(request) };
  const staffId = await clockedStaffId(request);
  if (!staffId) throw new ApiError(401, "STAFF_LOCKED");
  return { manager: false, staffId };
}

export function withFloor(request: Request, fn: (floor: { manager: boolean; staffId: string | null }) => Promise<unknown>) {
  return handle(async () => fn(await assertFloor(request)));
}
