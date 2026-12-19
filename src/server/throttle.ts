import { sql } from "./db";
import { ApiError } from "./errors";
import type { Row } from "./serialize";

function text(row: Row, key: string): string {
  const value = row[key];
  return value == null ? "" : String(value);
}

export function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const parts = forwarded?.split(",").map((part) => part.trim()).filter(Boolean) ?? [];
  const ip = parts.at(-1) || request.headers.get("x-real-ip")?.trim() || "unknown";
  return ip.slice(0, 64).replace(/[^a-zA-Z0-9:.]/g, "") || "unknown";
}

export async function guardAttempt(bucket: string, limit = 5): Promise<void> {
  const rows = await sql<Row>("select failures, locked_until, updated_at from auth_attempts where bucket = $1", [bucket]);
  const row = rows[0];
  if (!row) return;
  const lockedUntil = row.locked_until ? new Date(String(row.locked_until)).getTime() : 0;
  if (lockedUntil > Date.now()) throw new ApiError(429, "TOO_MANY_ATTEMPTS");
  const updatedAt = new Date(text(row, "updated_at")).getTime();
  const fresh = Date.now() - updatedAt < 15 * 60 * 1000;
  if (fresh && Number(row.failures) >= limit) throw new ApiError(429, "TOO_MANY_ATTEMPTS");
}

export async function failAttempt(bucket: string, limit = 5): Promise<void> {
  await sql(
    `insert into auth_attempts (bucket, failures, locked_until, updated_at)
     values ($1, 1, null, now())
     on conflict (bucket) do update set
       failures = case
         when auth_attempts.locked_until is not null and auth_attempts.locked_until > now() then auth_attempts.failures
         when auth_attempts.updated_at < now() - interval '15 minutes' then 1
         else auth_attempts.failures + 1
       end,
       locked_until = case
         when auth_attempts.locked_until is not null and auth_attempts.locked_until > now() then auth_attempts.locked_until
         when auth_attempts.updated_at < now() - interval '15 minutes' then null
         when auth_attempts.failures + 1 >= $2 then now() + interval '15 minutes'
         else null
       end,
       updated_at = now()`,
    [bucket, limit],
  );
}

export async function clearAttempt(bucket: string): Promise<void> {
  await sql("delete from auth_attempts where bucket = $1", [bucket]);
}

export async function guardGuess(kind: string, request: Request, limit = 8): Promise<void> {
  await guardAttempt(`${kind}:${clientKey(request)}`, limit);
}

export async function noteGuessFailure(kind: string, request: Request, limit = 8): Promise<void> {
  await failAttempt(`${kind}:${clientKey(request)}`, limit);
}

export async function noteGuessSuccess(kind: string, request: Request): Promise<void> {
  await clearAttempt(`${kind}:${clientKey(request)}`);
}

export async function guardSignup(request: Request): Promise<void> {
  await guardAttempt(`signup:${clientKey(request)}`, 8);
}

export async function noteSignupFailure(request: Request): Promise<void> {
  await failAttempt(`signup:${clientKey(request)}`, 8);
}

export async function noteSignupSuccess(request: Request): Promise<void> {
  await clearAttempt(`signup:${clientKey(request)}`);
}

export async function guardOrder(customerId: string): Promise<void> {
  await guardAttempt(`order:${customerId}`, 20);
}

export async function noteOrder(customerId: string): Promise<void> {
  await failAttempt(`order:${customerId}`, 20);
}
