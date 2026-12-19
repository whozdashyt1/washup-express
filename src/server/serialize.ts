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
import type { CustomerDTO, CustomerSummary, TicketDTO } from "@/lib/types";

function visiblePublicId(owner: string, stored: string): string {
  const prefix = owner ? `${owner}:` : "";
  return prefix && stored.startsWith(prefix) ? stored.slice(prefix.length) : stored;
}

export type Row = Record<string, unknown>;

function str(row: Row, key: string): string {
  const value = row[key];
  return value == null ? "" : String(value);
}

function num(row: Row, key: string): number {
  const value = row[key];
  return value == null || value === "" ? 0 : Number(value);
}

function bool(row: Row, key: string): boolean {
  const value = row[key];
  return value === true || value === 1 || value === "t" || value === "true";
}

function date(row: Row, key: string): Date {
  const value = row[key];
  if (value instanceof Date) return value;
  return new Date(String(value));
}

function nullableDate(row: Row, key: string): Date | null {
  const value = row[key];
  if (value == null || value === "") return null;
  return value instanceof Date ? value : new Date(String(value));
}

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

export function annualOffers(rows: Row[], now = new Date()): CustomerDTO["annualOffers"] {
  const offers = {
    "50": { used: false, usedAt: null },
    "30": { used: false, usedAt: null },
    "15": { used: false, usedAt: null },
  } as CustomerDTO["annualOffers"];
  for (const row of rows) {
    const tierKey = str(row, "tier_key");
    if (tierKey !== "50" && tierKey !== "30" && tierKey !== "15") continue;
    const usedAt = nullableDate(row, "used_at");
    offers[tierKey as SaveTierKey] = {
      used: isOfferLocked(usedAt, now),
      usedAt: usedAt ? usedAt.toISOString() : null,
    };
  }
  return offers;
}

export function serializeTicket(row: Row): TicketDTO {
  const assigneeId = str(row, "staff_id") || str(row, "assignee_id");
  const assigneeName = str(row, "staff_name");
  return {
    publicId: visiblePublicId(str(row, "owner_sub"), str(row, "public_id")),
    kind: asKind(str(row, "kind")),
    titleKey: str(row, "title_key"),
    titleParams: parseJson(str(row, "title_params") || "{}"),
    priceLabel: str(row, "price_label"),
    paid: bool(row, "paid"),
    locationKey: str(row, "location_key"),
    locationParams: parseJson(str(row, "location_params") || "{}"),
    customerLabel: str(row, "customer_label"),
    customerSlug: str(row, "customer_slug"),
    status: asStatus(str(row, "status")),
    assignee: assigneeId && assigneeName ? { id: assigneeId, name: assigneeName } : null,
    createdAt: date(row, "created_at").toISOString(),
    updatedAt: date(row, "updated_at").toISOString(),
  };
}

export function serializeCustomer(customer: Row, ledger: Row[], vouchers: Row[], tickets: Row[], saves: Row[], now = new Date()): CustomerDTO {
  const today = houstonDate(now);
  return {
    slug: str(customer, "persona") || str(customer, "slug"),
    name: str(customer, "name"),
    firstName: str(customer, "first_name") || str(customer, "name").split(/\s+/)[0] || "",
    lastName: str(customer, "last_name") || str(customer, "name").split(/\s+/).slice(1).join(" "),
    phone: str(customer, "phone"),
    email: str(customer, "email"),
    smsConsent: bool(customer, "sms_consent"),
    plate: str(customer, "plate"),
    vehicleMake: str(customer, "vehicle_make"),
    vehicleColor: str(customer, "vehicle_color"),
    tier: asTier(str(customer, "tier")),
    enrolled: bool(customer, "enrolled"),
    points: num(customer, "points"),
    membershipStatus: asMembership(str(customer, "membership_status")),
    planName: str(customer, "plan_name"),
    planPriceCents: num(customer, "plan_price_cents"),
    singleWashPriceCents: num(customer, "single_wash_price_cents"),
    monthlyWashes: num(customer, "monthly_washes"),
    dailyVisitAwarded: str(customer, "daily_visit_awarded_on") === today,
    referralCode: str(customer, "referral_code"),
    fragranceScent: str(customer, "fragrance_scent"),
    isParked: bool(customer, "is_parked"),
    selectedBay: num(customer, "selected_bay"),
    freeWashCode: str(customer, "free_wash_code") || null,
    lastRetentionNote: str(customer, "last_retention_note"),
    updatedAt: date(customer, "updated_at").toISOString(),
    ledger: ledger.map((entry) => ({
      id: str(entry, "id"),
      labelKey: str(entry, "label_key"),
      labelParams: parseJson(str(entry, "label_params") || "{}"),
      points: num(entry, "points"),
      createdAt: date(entry, "created_at").toISOString(),
    })),
    vouchers: vouchers.map((voucher) => ({
      id: str(voucher, "id"),
      titleKey: str(voucher, "title_key"),
      code: str(voucher, "code"),
      used: bool(voucher, "used"),
      createdAt: date(voucher, "created_at").toISOString(),
    })),
    tickets: tickets.map((ticket) => serializeTicket({ ...ticket, customer_slug: str(customer, "persona") || str(customer, "slug") })),
    annualOffers: annualOffers(saves, now),
  };
}

export function summarizeCustomer(customer: Row, saves: Row[], now = new Date()): CustomerSummary {
  const today = houstonDate(now);
  return {
    slug: str(customer, "persona") || str(customer, "slug"),
    name: str(customer, "name"),
    phone: str(customer, "phone"),
    tier: asTier(str(customer, "tier")),
    enrolled: bool(customer, "enrolled"),
    points: num(customer, "points"),
    membershipStatus: asMembership(str(customer, "membership_status")),
    plate: str(customer, "plate"),
    planName: str(customer, "plan_name"),
    planPriceCents: num(customer, "plan_price_cents"),
    singleWashPriceCents: num(customer, "single_wash_price_cents"),
    monthlyWashes: num(customer, "monthly_washes"),
    dailyVisitAwarded: str(customer, "daily_visit_awarded_on") === today,
    annualOffers: annualOffers(saves, now),
  };
}

export function serializeEvent(row: Row) {
  return {
    id: str(row, "id"),
    type: str(row, "type"),
    message: str(row, "message"),
    createdAt: date(row, "created_at").toISOString(),
    customerSlug: str(row, "customer_slug") || null,
  };
}
