export const LOCATION = "8405 N. Houston Rosslyn Rd.";
export const PORTAL_URL = "https://portalv3.wash.me/washup";

export function formatPhone(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}
export const PLANS_URL = "https://washuptx.com/carwash";
export const BRAND_BLUE = "#0B4F9C";
export const BRAND_GREEN = "#6BC048";
export const BRAND_NAVY = "#0D2B56";

export const POINTS_PER_DOLLAR = 10;
export const MEMBER_DAILY_VISIT_POINTS = 25;
export const EXPRESS_RENEWAL_POINTS = 400;
export const SIGNUP_BONUS_POINTS = 100;
export const NON_MEMBER_VISIT_DOLLARS = 20;
export const SAVE_WINDOW_MS = 365 * 24 * 60 * 60 * 1000;

export const DEMO_CUSTOMERS = [
  { slug: "guest-jordan", label: "New Visitor" },
  { slug: "rewards-alex", label: "WashUp Rewards (1x)" },
  { slug: "express-sarah", label: "Express Loyalty (2x)" },
] as const;

export const DEFAULT_SLUG = "express-sarah";

export type Tier = "NEW" | "REWARDS" | "EXPRESS";
export type MembershipStatus = "NONE" | "ACTIVE" | "PAUSED" | "CANCELLED";
export type TicketStatus = "NEW" | "IN_PROGRESS" | "DONE";
export type TicketKind = "supply" | "alert" | "detail" | "save" | "cancel";
export type SaveReason = "price" | "unused" | "moving" | "vehicle" | "quality";
export type OfferKind = "pause" | "transfer" | "rewash" | "discount" | "fallback";
export type SaveTierKey = "50" | "30" | "15";
export type Lang = "en" | "es";

export const SAVE_REASONS = ["price", "unused", "moving", "vehicle", "quality"] as const satisfies readonly SaveReason[];
export const SAVE_TIER_KEYS: SaveTierKey[] = ["50", "30", "15"];

export const REWARDS = [
  { id: "fragrance", cost: 150 },
  { id: "hand-dry", cost: 400 },
  { id: "rims", cost: 550 },
  { id: "ultimate", cost: 800 },
] as const;

/** Legacy single-service catalog kept for seeded ledger/reward labels. */
export const DETAILS = [
  { id: "hand-dry", price: 12 },
  { id: "rims", price: 15 },
  { id: "carpet", price: 25 },
  { id: "headlight", price: 35 },
] as const;

export const SUPPLIES = ["apc", "window", "fragrance"] as const;

export const BAY_ITEMS = [
  { key: "towels", label: "Microfiber towels" },
  { key: "brush", label: "Brushes" },
  { key: "glass", label: "Glass cleaner" },
  { key: "tire", label: "Tire shine" },
  { key: "freshener", label: "Air freshener" },
  { key: "apc", label: "All-purpose cleaner" },
  { key: "window", label: "Window cleaner" },
] as const;

export function bayItemLabel(key: string): string {
  return BAY_ITEMS.find((item) => item.key === key)?.label ?? key;
}
export const SCENTS = ["Cherry Scent", "New Car Scent"] as const;
export const ALERTS = ["towels", "vacuum", "trash"] as const;

export const PLANS = [
  { id: "ultimate", monthlyCents: 3999, singleCents: 2500 },
  { id: "deluxe", monthlyCents: 3199, singleCents: 2000 },
  { id: "shine", monthlyCents: 2699, singleCents: 1500 },
  { id: "splash", monthlyCents: 1999, singleCents: 1000 },
] as const;

export type RewardId = (typeof REWARDS)[number]["id"];
export type DetailId = (typeof DETAILS)[number]["id"];
export type SupplyId = (typeof SUPPLIES)[number];
export type AlertId = (typeof ALERTS)[number];
export type Scent = (typeof SCENTS)[number];

export function multiplier(tier: Tier): number {
  return tier === "EXPRESS" ? 2 : 1;
}

export function pointsForSpend(dollars: number, tier: Tier): number {
  return Math.round(dollars * POINTS_PER_DOLLAR * multiplier(tier));
}

export function memberVisitAward(alreadyAwardedToday: boolean): { points: number; capped: boolean } {
  if (alreadyAwardedToday) return { points: 0, capped: true };
  return { points: MEMBER_DAILY_VISIT_POINTS, capped: false };
}

export function referralPoints(tier: Tier): number {
  return tier === "EXPRESS" ? 500 : 250;
}

export function isOfferLocked(usedAt: Date | null | undefined, now = new Date()): boolean {
  if (!usedAt) return false;
  return now.getTime() - usedAt.getTime() < SAVE_WINDOW_MS;
}

export function houstonDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Chicago",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function dollarsFromCents(cents: number): number {
  return cents / 100;
}

export function money(cents: number): string {
  return (cents / 100).toFixed(2);
}

export function formatWholeOrMoney(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2);
}

export function planPriceLabel(monthlyCents: number, singleCents: number, lang: Lang): string {
  const monthly = money(monthlyCents);
  const single = singleCents % 100 === 0 ? String(singleCents / 100) : money(singleCents);
  return lang === "es" ? `$${monthly}/mes ($${single} sencillo)` : `$${monthly}/mo ($${single} single)`;
}

export function discountPriceLabel(planPriceCents: number, pct: number): string {
  const planPrice = planPriceCents / 100;
  return (planPrice * (1 - pct / 100)).toFixed(2);
}

export function detailById(id: string) {
  return DETAILS.find((item) => item.id === id) ?? null;
}

export function rewardById(id: string) {
  return REWARDS.find((item) => item.id === id) ?? null;
}

export function parseJson(value: string): Record<string, string> {
  try {
    const parsed = JSON.parse(value) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return {};
    const out: Record<string, string> = {};
    for (const [key, entry] of Object.entries(parsed)) {
      if (typeof entry === "string" || typeof entry === "number") out[key] = String(entry);
    }
    return out;
  } catch {
    return {};
  }
}
