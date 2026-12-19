import { createHash, randomBytes } from "node:crypto";
import { PLANS, SIGNUP_BONUS_POINTS } from "@/lib/constants";
import { newId, sql } from "./db";
import { ApiError } from "./errors";
import { code, getCustomer } from "./customers";
import { hashPassword, verifyPassword } from "./password";
import type { Row } from "./serialize";

const COOKIE = "washup_session";

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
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

export function applySessionCookie(response: Response, request: Request, token: string | null): Response {
  const secure = secureCookie(request);
  const value = token ?? "";
  const maxAge = token ? 60 * 60 * 24 * 365 : 0;
  response.headers.append(
    "set-cookie",
    `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure ? "; Secure" : ""}`,
  );
  return response;
}

function digits(value: string): string {
  return value.replace(/\D/g, "");
}

export async function sessionRow(request: Request): Promise<Row | null> {
  const token = readCookie(request);
  if (!token) return null;
  const rows = await sql<Row>(
    `select c.* from customer_sessions s
     join customers c on c.id = s.customer_id
     where s.token_hash = $1 and c.is_sample = false`,
    [hashToken(token)],
  );
  return rows[0] ?? null;
}

async function issueSession(customerId: string): Promise<string> {
  const token = randomBytes(32).toString("hex");
  await sql(`insert into customer_sessions (token_hash, customer_id) values ($1, $2)`, [hashToken(token), customerId]);
  return token;
}

export async function currentCustomer(request: Request) {
  const row = await sessionRow(request);
  if (!row) return null;
  return getCustomer(String(row.owner_sub), String(row.persona || "self"));
}

export async function signup(input: {
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  plate: string;
  planId: string;
  password: string;
  smsConsent: boolean;
}) {
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const name = `${firstName} ${lastName}`.trim();
  const email = input.email.trim().toLowerCase();
  const phone = digits(input.phone);
  const plate = input.plate.trim().toUpperCase();
  const password = input.password;
  if (firstName.length < 1 || lastName.length < 1) throw new ApiError(400, "NEED_NAME");
  if (password.length < 8) throw new ApiError(400, "NEED_PASSWORD");
  if (phone.length !== 10) throw new ApiError(400, "NEED_CONTACT");
  if (email && !email.includes("@")) throw new ApiError(400, "NEED_CONTACT");
  if (plate.length > 20) throw new ApiError(400, "INVALID");
  if (input.smsConsent !== true) throw new ApiError(400, "NEED_SMS_CONSENT");
  if (phone.length >= 7) {
    const taken = await sql<Row>("select id from customers where is_sample = false and phone = $1", [phone]);
    if (taken.length) throw new ApiError(409, "ALREADY_ENROLLED");
  }
  if (email.includes("@")) {
    const taken = await sql<Row>("select id from customers where is_sample = false and lower(email) = $1", [email]);
    if (taken.length) throw new ApiError(409, "ALREADY_ENROLLED");
  } else if (email) {
    throw new ApiError(400, "NEED_CONTACT");
  }

  const express = PLANS.find((plan) => plan.id === input.planId);
  const rewards = input.planId === "rewards" || !express;
  const id = newId();
  const owner = `acct:${id}`;
  const planName = express ? (express.id === "ultimate" ? "Ultimate WashUp" : express.id === "deluxe" ? "Deluxe Detail" : express.id === "shine" ? "Shine & Go" : "Quick Splash") : "";
  const freeWashCode = rewards ? code("FREE-QS") : null;
  const referral = `WUP-${name.replace(/[^A-Za-z]/g, "").slice(0, 6).toUpperCase() || "MEMBER"}${id.slice(0, 4).toUpperCase()}`;
  const passwordHash = await hashPassword(password);

  await sql(
    `insert into customers (
      id, slug, persona, owner_sub, name, first_name, last_name, phone, email, plate, tier, enrolled, points,
      membership_status, plan_name, plan_price_cents, single_wash_price_cents, monthly_washes,
      referral_code, free_wash_code, is_sample, password_hash, sms_consent
    ) values (
      $1, $1, 'self', $2, $3, $16, $17, $4, $5, $6, $7, true, $8,
      $9, $10, $11, $12, 0,
      $13, $14, false, $15, true
    )`,
    [
      id,
      owner,
      name,
      phone,
      email,
      plate,
      rewards ? "REWARDS" : "EXPRESS",
      rewards ? SIGNUP_BONUS_POINTS : 0,
      rewards ? "NONE" : "ACTIVE",
      planName,
      express?.monthlyCents ?? 0,
      express?.singleCents ?? 0,
      referral,
      freeWashCode,
      passwordHash,
      firstName,
      lastName,
    ],
  );
  if (rewards) {
    await sql(`insert into ledger_entries (id, customer_id, label_key, points) values ($1, $2, 'ledger.signup', $3)`, [
      newId(),
      id,
      SIGNUP_BONUS_POINTS,
    ]);
    await sql(`insert into vouchers (id, customer_id, title_key, code) values ($1, $2, 'voucher.freeSplash', $3)`, [
      newId(),
      id,
      freeWashCode,
    ]);
  }
  const token = await issueSession(id);
  return { token, customerId: id, customer: await getCustomer(owner, "self") };
}

export async function signin(contact: string, password: string) {
  const raw = contact.trim();
  const email = raw.toLowerCase();
  const phone = digits(raw);
  const rows = await sql<Row>(
    `select * from customers
     where is_sample = false and (
       ($1 <> '' and phone = $1) or ($2 like '%@%' and lower(email) = $2)
     )
     limit 1`,
    [phone.length >= 7 ? phone : "", email],
  );
  const row = rows[0];
  const matches = row ? await verifyPassword(password, String(row.password_hash || "")) : await verifyPassword(password, "");
  if (!row || !matches) throw new ApiError(401, "AUTH_FAILED");
  const token = await issueSession(String(row.id));
  return { token, customerId: String(row.id), customer: await getCustomer(String(row.owner_sub), String(row.persona || "self")) };
}

export async function signout(request: Request) {
  const token = readCookie(request);
  if (token) await sql("delete from customer_sessions where token_hash = $1", [hashToken(token)]);
}
