import type { Customer, LedgerEntry, StaffMember, Ticket, Voucher, AnnualSaveUsage, WashAssistEvent } from "@prisma/client";
import {
  houstonDate,
  isOfferLocked,
  parseJson,
  type MembershipStatus,
  type SaveTierKey,
  type TicketKind,
  type TicketStatus,
  type Tier,
} from "@/lib/constants";
import type { CustomerDTO, CustomerSummary, StaffDTO, TicketDTO, WashEventDTO } from "@/lib/types";

type TicketRow = Ticket & { assignee: StaffMember | null; customer?: { slug: string } | null };
type CustomerRow = Customer & {
  ledger: LedgerEntry[];
  vouchers: Voucher[];
  tickets: TicketRow[];
  saveOffers: AnnualSaveUsage[];
};

export const customerInclude = {
  ledger: { orderBy: { createdAt: "desc" as const }, take: 12 },
  vouchers: { orderBy: { createdAt: "desc" as const } },
  tickets: {
    where: { archived: false },
    orderBy: { createdAt: "desc" as const },
    take: 8,
    include: { assignee: true },
  },
  saveOffers: true,
};

function asTier(value: string): Tier {
  if (value === "REWARDS" || value === "EXPRESS" || value === "NEW") return value;
  return "NEW";
}

function asMembership(value: string): MembershipStatus {
  if (value === "ACTIVE" || value === "PAUSED" || value === "CANCELLED" || value === "NONE") return value;
  return "NONE";
}

function asStatus(value: string): TicketStatus {
  if (value === "IN_PROGRESS" || value === "DONE" || value === "NEW") return value;
  return "NEW";
}

function asKind(value: string): TicketKind {
  if (value === "supply" || value === "alert" || value === "detail" || value === "save" || value === "cancel") return value;
  return "alert";
}

export function annualOffers(rows: AnnualSaveUsage[], now = new Date()): CustomerDTO["annualOffers"] {
  const offers = {
    "50": { used: false, usedAt: null },
    "30": { used: false, usedAt: null },
    "15": { used: false, usedAt: null },
  } as CustomerDTO["annualOffers"];
  for (const row of rows) {
    if (row.tierKey !== "50" && row.tierKey !== "30" && row.tierKey !== "15") continue;
    const key = row.tierKey as SaveTierKey;
    offers[key] = { used: isOfferLocked(row.usedAt, now), usedAt: row.usedAt.toISOString() };
  }
  return offers;
}

export function serializeTicket(ticket: TicketRow): TicketDTO {
  return {
    publicId: ticket.publicId,
    kind: asKind(ticket.kind),
    titleKey: ticket.titleKey,
    titleParams: parseJson(ticket.titleParams),
    priceLabel: ticket.priceLabel,
    paid: ticket.paid,
    locationKey: ticket.locationKey,
    locationParams: parseJson(ticket.locationParams),
    customerLabel: ticket.customerLabel,
    customerSlug: ticket.customer?.slug ?? "",
    status: asStatus(ticket.status),
    assignee: ticket.assignee ? { id: ticket.assignee.id, name: ticket.assignee.name } : null,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
  };
}

export function serializeCustomer(customer: CustomerRow, now = new Date()): CustomerDTO {
  const today = houstonDate(now);
  return {
    slug: customer.slug,
    name: customer.name,
    phone: customer.phone,
    plate: customer.plate,
    vehicleMake: customer.vehicleMake,
    vehicleColor: customer.vehicleColor,
    tier: asTier(customer.tier),
    enrolled: customer.enrolled,
    points: customer.points,
    membershipStatus: asMembership(customer.membershipStatus),
    planName: customer.planName,
    planPriceCents: customer.planPriceCents,
    singleWashPriceCents: customer.singleWashPriceCents,
    monthlyWashes: customer.monthlyWashes,
    dailyVisitAwarded: customer.dailyVisitAwardedOn === today,
    referralCode: customer.referralCode,
    fragranceScent: customer.fragranceScent,
    isParked: customer.isParked,
    selectedBay: customer.selectedBay,
    freeWashCode: customer.freeWashCode,
    lastRetentionNote: customer.lastRetentionNote,
    updatedAt: customer.updatedAt.toISOString(),
    ledger: customer.ledger.map((entry) => ({
      id: entry.id,
      labelKey: entry.labelKey,
      labelParams: parseJson(entry.labelParams),
      points: entry.points,
      createdAt: entry.createdAt.toISOString(),
    })),
    vouchers: customer.vouchers.map((voucher) => ({
      id: voucher.id,
      titleKey: voucher.titleKey,
      code: voucher.code,
      used: voucher.used,
      createdAt: voucher.createdAt.toISOString(),
    })),
    tickets: customer.tickets.map((ticket) => serializeTicket({ ...ticket, customer: { slug: customer.slug } })),
    annualOffers: annualOffers(customer.saveOffers, now),
  };
}

export function summarizeCustomer(customer: Customer & { saveOffers: AnnualSaveUsage[] }, now = new Date()): CustomerSummary {
  const today = houstonDate(now);
  return {
    slug: customer.slug,
    name: customer.name,
    phone: customer.phone,
    tier: asTier(customer.tier),
    enrolled: customer.enrolled,
    points: customer.points,
    membershipStatus: asMembership(customer.membershipStatus),
    plate: customer.plate,
    planName: customer.planName,
    planPriceCents: customer.planPriceCents,
    singleWashPriceCents: customer.singleWashPriceCents,
    monthlyWashes: customer.monthlyWashes,
    dailyVisitAwarded: customer.dailyVisitAwardedOn === today,
    annualOffers: annualOffers(customer.saveOffers, now),
  };
}

export function serializeStaff(staff: StaffMember): StaffDTO {
  return { id: staff.id, name: staff.name, role: staff.role };
}

export function serializeEvent(event: WashAssistEvent & { customer?: { slug: string } | null }): WashEventDTO {
  return {
    id: event.id,
    type: event.type,
    message: event.message,
    createdAt: event.createdAt.toISOString(),
    customerSlug: event.customer?.slug ?? null,
  };
}
