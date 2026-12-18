import {
  EXPRESS_RENEWAL_POINTS,
  houstonDate,
  MEMBER_DAILY_VISIT_POINTS,
  money,
  NON_MEMBER_VISIT_DOLLARS,
  pointsForSpend,
  referralPoints,
} from "@/lib/constants";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { getCustomer, logEvent } from "./customers";

async function requireBySlugOrPlate(input: { customerSlug?: string; plate?: string }) {
  if (input.customerSlug) {
    const customer = await prisma.customer.findUnique({ where: { slug: input.customerSlug } });
    if (!customer) throw new ApiError(404, "NOT_FOUND");
    return customer;
  }
  if (input.plate) {
    const customer = await prisma.customer.findFirst({ where: { plate: input.plate.trim().toUpperCase() } });
    if (!customer) throw new ApiError(404, "NOT_FOUND");
    return customer;
  }
  throw new ApiError(400, "INVALID");
}

export async function simulateVisit(input: { customerSlug?: string; plate?: string; now?: Date; source?: string }) {
  const now = input.now ?? new Date();
  const customer = await requireBySlugOrPlate(input);
  if (!customer.enrolled) throw new ApiError(400, "ENROLL_REQUIRED");
  const today = houstonDate(now);

  let message = "";
  let pointsAwarded = 0;

  if (customer.tier === "EXPRESS") {
    const claimed = await prisma.customer.updateMany({
      where: {
        id: customer.id,
        OR: [{ dailyVisitAwardedOn: null }, { dailyVisitAwardedOn: { not: today } }],
      },
      data: {
        points: { increment: MEMBER_DAILY_VISIT_POINTS },
        monthlyWashes: { increment: 1 },
        dailyVisitAwardedOn: today,
      },
    });
    if (claimed.count === 1) {
      pointsAwarded = MEMBER_DAILY_VISIT_POINTS;
      await prisma.ledgerEntry.create({
        data: { customerId: customer.id, labelKey: "ledger.dailyVisitCap", points: pointsAwarded, createdAt: now },
      });
      message = "WashAssist LPR scan: Member 1st wash today -> +25 pts awarded.";
    } else {
      await prisma.ledgerEntry.create({
        data: { customerId: customer.id, labelKey: "ledger.secondVisit", points: 0, createdAt: now },
      });
      message = "WashAssist LPR scan: Member 2nd wash today -> 0 pts (1 visit/day cap enforced).";
    }
  } else {
    pointsAwarded = pointsForSpend(NON_MEMBER_VISIT_DOLLARS, "REWARDS");
    await prisma.customer.update({ where: { id: customer.id }, data: { points: { increment: pointsAwarded } } });
    await prisma.ledgerEntry.create({
      data: {
        customerId: customer.id,
        labelKey: "ledger.singleWash",
        labelParams: JSON.stringify({ amount: String(NON_MEMBER_VISIT_DOLLARS) }),
        points: pointsAwarded,
        createdAt: now,
      },
    });
    message = `WashAssist POS sync: Non-member paid $${NON_MEMBER_VISIT_DOLLARS} -> +${pointsAwarded} pts (1x rate).`;
  }

  await logEvent({
    type: "visit",
    customerId: customer.id,
    message,
    payload: { source: input.source ?? "simulation", pointsAwarded },
  });
  return { message, pointsAwarded, customer: await getCustomer(customer.slug) };
}

export async function simulateRenewal(input: { customerSlug?: string; plate?: string; source?: string }) {
  const customer = await requireBySlugOrPlate(input);
  if (customer.tier !== "EXPRESS") {
    await logEvent({
      type: "renewal",
      customerId: customer.id,
      message: "Monthly renewal skipped: customer is not on an Unlimited Membership.",
      payload: { source: input.source ?? "simulation" },
    });
    throw new ApiError(400, "NOT_UNLIMITED");
  }

  const price = money(customer.planPriceCents || 3999);
  await prisma.customer.update({
    where: { id: customer.id },
    data: { points: { increment: EXPRESS_RENEWAL_POINTS } },
  });
  await prisma.ledgerEntry.create({
    data: { customerId: customer.id, labelKey: "ledger.renewalBilling", points: EXPRESS_RENEWAL_POINTS },
  });
  const message = `WashAssist Billing Webhook: $${price} paid -> +400 Express Loyalty points.`;
  await logEvent({
    type: "renewal",
    customerId: customer.id,
    message,
    payload: { source: input.source ?? "simulation", points: EXPRESS_RENEWAL_POINTS },
  });
  return { message, pointsAwarded: EXPRESS_RENEWAL_POINTS, customer: await getCustomer(customer.slug) };
}

export async function simulateReferral(input: { customerSlug?: string; plate?: string; source?: string }) {
  const customer = await requireBySlugOrPlate(input);
  if (!customer.enrolled) throw new ApiError(400, "ENROLL_FOR_REFERRAL");
  const tier = customer.tier === "EXPRESS" ? "EXPRESS" : "REWARDS";
  const bonus = referralPoints(tier);
  const mult = tier === "EXPRESS" ? "2x" : "1x";
  await prisma.customer.update({ where: { id: customer.id }, data: { points: { increment: bonus } } });
  await prisma.ledgerEntry.create({
    data: {
      customerId: customer.id,
      labelKey: "ledger.referral",
      labelParams: JSON.stringify({ mult }),
      points: bonus,
    },
  });
  const message = `Referral verified (friend washed) -> +${bonus} pts awarded.`;
  await logEvent({
    type: "referral",
    customerId: customer.id,
    message,
    payload: { source: input.source ?? "simulation", points: bonus },
  });
  return { message, pointsAwarded: bonus, customer: await getCustomer(customer.slug) };
}

export async function recordSync(input: { customerSlug?: string; plate?: string; message?: string; source?: string }) {
  let customerId: string | null = null;
  let slug: string | null = null;
  if (input.customerSlug || input.plate) {
    const customer = await requireBySlugOrPlate(input);
    customerId = customer.id;
    slug = customer.slug;
  }
  const message = input.message?.trim() || "WashAssist webhook sync received.";
  await logEvent({ type: "sync", customerId, message, payload: { source: input.source ?? "webhook" } });
  return { message, customer: slug ? await getCustomer(slug) : null };
}
