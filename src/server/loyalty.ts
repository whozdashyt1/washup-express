import {
  EXPRESS_RENEWAL_POINTS,
  houstonDate,
  MEMBER_DAILY_VISIT_POINTS,
  money,
  NON_MEMBER_VISIT_DOLLARS,
  pointsForSpend,
  referralPoints,
} from "@/lib/constants";
import { newId, sql } from "./db";
import { ApiError } from "./errors";
import { getCustomer, logEvent, ownedCustomer } from "./customers";
import type { Row } from "./serialize";

async function requireBySlugOrPlate(input: { owner?: string; customerSlug?: string; plate?: string }) {
  if (input.customerSlug && input.owner) {
    const customer = await ownedCustomer(input.owner, input.customerSlug);
    if (!customer) throw new ApiError(404, "NOT_FOUND");
    return customer;
  }
  if (input.plate) {
    const plate = input.plate.trim().toUpperCase();
    const customer = input.owner
      ? await sql<Row>("select * from customers where is_sample = false and owner_sub = $1 and plate = $2 limit 1", [input.owner, plate])
      : await sql<Row>("select * from customers where is_sample = false and plate = $1 limit 1", [plate]);
    if (!customer[0]) throw new ApiError(404, "NOT_FOUND");
    return customer[0];
  }
  throw new ApiError(400, "INVALID");
}

export async function simulateVisit(input: { owner?: string; customerSlug?: string; plate?: string; now?: Date; source?: string }) {
  const now = input.now ?? new Date();
  const customer = await requireBySlugOrPlate(input);
  if (customer.enrolled !== true) throw new ApiError(400, "ENROLL_REQUIRED");
  const today = houstonDate(now);
  let message = "";
  let pointsAwarded = 0;

  if (customer.tier === "EXPRESS") {
    const claimed = await sql<Row>(
      `update customers
       set points = points + $2, monthly_washes = monthly_washes + 1, daily_visit_awarded_on = $3, updated_at = now()
       where id = $1 and (daily_visit_awarded_on is null or daily_visit_awarded_on <> $3)
       returning id`,
      [customer.id, MEMBER_DAILY_VISIT_POINTS, today],
    );
    if (claimed.length === 1) {
      pointsAwarded = MEMBER_DAILY_VISIT_POINTS;
      await sql(`insert into ledger_entries (id, customer_id, label_key, points, created_at) values ($1, $2, 'ledger.dailyVisitCap', $3, $4)`, [
        newId(),
        customer.id,
        pointsAwarded,
        now,
      ]);
      message = "WashAssist LPR scan: Member 1st wash today -> +25 pts awarded.";
    } else {
      await sql(`insert into ledger_entries (id, customer_id, label_key, points, created_at) values ($1, $2, 'ledger.secondVisit', 0, $3)`, [
        newId(),
        customer.id,
        now,
      ]);
      message = "WashAssist LPR scan: Member 2nd wash today -> 0 pts (1 visit/day cap enforced).";
    }
  } else {
    pointsAwarded = pointsForSpend(NON_MEMBER_VISIT_DOLLARS, "REWARDS");
    await sql(`update customers set points = points + $2, updated_at = now() where id = $1`, [customer.id, pointsAwarded]);
    await sql(
      `insert into ledger_entries (id, customer_id, label_key, label_params, points, created_at) values ($1, $2, 'ledger.singleWash', $3, $4, $5)`,
      [newId(), customer.id, JSON.stringify({ amount: String(NON_MEMBER_VISIT_DOLLARS) }), pointsAwarded, now],
    );
    message = `WashAssist POS sync: Non-member paid $${NON_MEMBER_VISIT_DOLLARS} -> +${pointsAwarded} pts (1x rate).`;
  }

  await logEvent({
    type: "visit",
    owner: input.owner || String(customer.owner_sub || ""),
    customerId: String(customer.id),
    message,
    payload: { source: input.source ?? "simulation", pointsAwarded },
  });
  return { message, pointsAwarded, customer: await getCustomer(String(customer.owner_sub), String(customer.persona || "self")) };
}

export async function simulateRenewal(input: { owner?: string; customerSlug?: string; plate?: string; source?: string }) {
  const customer = await requireBySlugOrPlate(input);
  if (customer.tier !== "EXPRESS") {
    await logEvent({
      type: "renewal",
      owner: input.owner || String(customer.owner_sub || ""),
      customerId: String(customer.id),
      message: "Monthly renewal skipped: customer is not on an Unlimited Membership.",
      payload: { source: input.source ?? "simulation" },
    });
    throw new ApiError(400, "NOT_UNLIMITED");
  }

  const price = money(Number(customer.plan_price_cents) || 3999);
  await sql(`update customers set points = points + $2, updated_at = now() where id = $1`, [customer.id, EXPRESS_RENEWAL_POINTS]);
  await sql(`insert into ledger_entries (id, customer_id, label_key, points) values ($1, $2, 'ledger.renewalBilling', $3)`, [
    newId(),
    customer.id,
    EXPRESS_RENEWAL_POINTS,
  ]);
  const message = `WashAssist Billing Webhook: $${price} paid -> +400 Express Loyalty points.`;
  await logEvent({
    type: "renewal",
    owner: input.owner || String(customer.owner_sub || ""),
    customerId: String(customer.id),
    message,
    payload: { source: input.source ?? "simulation", points: EXPRESS_RENEWAL_POINTS },
  });
  return { message, pointsAwarded: EXPRESS_RENEWAL_POINTS, customer: await getCustomer(String(customer.owner_sub), String(customer.persona || "self")) };
}

export async function simulateReferral(input: { owner?: string; customerSlug?: string; plate?: string; source?: string }) {
  const customer = await requireBySlugOrPlate(input);
  if (customer.enrolled !== true) throw new ApiError(400, "ENROLL_FOR_REFERRAL");
  const tier = customer.tier === "EXPRESS" ? "EXPRESS" : "REWARDS";
  const bonus = referralPoints(tier);
  const mult = tier === "EXPRESS" ? "2x" : "1x";
  await sql(`update customers set points = points + $2, updated_at = now() where id = $1`, [customer.id, bonus]);
  await sql(`insert into ledger_entries (id, customer_id, label_key, label_params, points) values ($1, $2, 'ledger.referral', $3, $4)`, [
    newId(),
    customer.id,
    JSON.stringify({ mult }),
    bonus,
  ]);
  const message = `Referral verified (friend washed) -> +${bonus} pts awarded.`;
  await logEvent({
    type: "referral",
    owner: input.owner || String(customer.owner_sub || ""),
    customerId: String(customer.id),
    message,
    payload: { source: input.source ?? "simulation", points: bonus },
  });
  return { message, pointsAwarded: bonus, customer: await getCustomer(String(customer.owner_sub), String(customer.persona || "self")) };
}

export async function recordSync(input: { owner?: string; customerSlug?: string; plate?: string; message?: string; source?: string }) {
  let customerId: string | null = null;
  let persona: string | null = null;
  if (input.customerSlug || input.plate) {
    const customer = await requireBySlugOrPlate(input);
    customerId = String(customer.id);
    persona = String(customer.persona || customer.slug);
  }
  const message = input.message?.trim() || "WashAssist webhook sync received.";
  await logEvent({ type: "sync", owner: input.owner || "", customerId, message, payload: { source: input.source ?? "webhook" } });
  return { message, customer: persona && customerId ? await getCustomer(String((await sql<Row>("select owner_sub, persona from customers where id = $1", [customerId]))[0]?.owner_sub || ""), persona) : null };
}
