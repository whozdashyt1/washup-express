import { randomInt } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { SIGNUP_BONUS_POINTS, type Scent } from "@/lib/constants";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { customerInclude, serializeCustomer, summarizeCustomer } from "./serialize";

const SLUG_ORDER = ["guest-jordan", "rewards-alex", "express-sarah"];

export function code(prefix: string): string {
  return `${prefix}-${randomInt(1000, 10000)}`;
}

export async function nextPublicId(tx: Prisma.TransactionClient, prefix: "T" | "S" | "C"): Promise<string> {
  const rows = await tx.ticket.findMany({ select: { publicId: true } });
  const floor = prefix === "T" ? 104 : prefix === "S" ? 199 : 299;
  let max = floor;
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  for (const row of rows) {
    const match = row.publicId.match(pattern);
    if (match) max = Math.max(max, Number(match[1]));
  }
  return `${prefix}-${max + 1}`;
}

export function tierShort(tier: string): string {
  if (tier === "EXPRESS") return "Express 2x";
  if (tier === "REWARDS") return "Rewards 1x";
  return "Guest";
}

export function customerLabel(customer: { name: string; tier: string; plate: string }): string {
  return `${customer.name} (${tierShort(customer.tier)} · ${customer.plate || "no plate"})`;
}

export async function logEvent(input: {
  type: string;
  message: string;
  customerId?: string | null;
  payload?: Record<string, unknown>;
}) {
  await prisma.washAssistEvent.create({
    data: {
      type: input.type,
      message: input.message,
      customerId: input.customerId ?? null,
      payload: JSON.stringify(input.payload ?? {}),
    },
  });
}

export async function getCustomer(slug: string) {
  const customer = await prisma.customer.findUnique({ where: { slug }, include: customerInclude });
  if (!customer) throw new ApiError(404, "NOT_FOUND");
  return serializeCustomer(customer);
}

export async function listCustomers() {
  const rows = await prisma.customer.findMany({ include: { saveOffers: true } });
  rows.sort((a, b) => {
    const ai = SLUG_ORDER.indexOf(a.slug);
    const bi = SLUG_ORDER.indexOf(b.slug);
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return rows.map((row) => summarizeCustomer(row));
}

export async function updateProfile(
  slug: string,
  input: {
    isParked?: boolean;
    selectedBay?: number;
    vehicleMake?: string;
    vehicleColor?: string;
    fragranceScent?: Scent;
  },
) {
  const existing = await prisma.customer.findUnique({ where: { slug } });
  if (!existing) throw new ApiError(404, "NOT_FOUND");
  await prisma.customer.update({
    where: { slug },
    data: {
      isParked: input.isParked,
      selectedBay: input.selectedBay,
      vehicleMake: input.vehicleMake?.trim(),
      vehicleColor: input.vehicleColor?.trim(),
      fragranceScent: input.fragranceScent,
    },
  });
  return getCustomer(slug);
}

export async function enrollCustomer(slug: string, input: { phone: string; plate: string }) {
  const phone = input.phone.trim();
  const plate = input.plate.trim().toUpperCase();
  if (phone.length < 7 || plate.length < 2) throw new ApiError(400, "PHONE_PLATE_REQUIRED");

  const existing = await prisma.customer.findUnique({ where: { slug } });
  if (!existing) throw new ApiError(404, "NOT_FOUND");
  if (existing.enrolled) throw new ApiError(409, "ALREADY_ENROLLED");

  const freeWashCode = code("FREE-QS");
  await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: existing.id },
      data: {
        phone,
        plate,
        enrolled: true,
        tier: "REWARDS",
        points: { increment: SIGNUP_BONUS_POINTS },
        freeWashCode,
        referralCode: `WUP-${plate.replace(/[^A-Z0-9]/g, "").slice(0, 8) || "NEW"}`,
      },
    });
    await tx.ledgerEntry.create({
      data: { customerId: existing.id, labelKey: "ledger.signup", points: SIGNUP_BONUS_POINTS },
    });
    await tx.voucher.create({
      data: { customerId: existing.id, titleKey: "voucher.freeSplash", code: freeWashCode },
    });
  });

  await logEvent({
    type: "enroll",
    customerId: existing.id,
    message: `New customer enrolled (${plate}) -> +100 pts & single-use Free Quick Splash voucher issued.`,
    payload: { plate, code: freeWashCode },
  });
  return getCustomer(slug);
}
