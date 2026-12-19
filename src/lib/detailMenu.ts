import type { Lang, Tier } from "./constants";
import { formatWholeOrMoney, pointsForSpend } from "./constants";

/** Unlimited Wash Club save on individual express add-ons. */
export const DETAIL_ADDON_MEMBER_DISCOUNT = 0.1;

/** Launch promo: Quick Interior Vacuum with any wash. */
export const QUICK_VAC_LAUNCH_PRICE = 7.99;

export const DETAIL_ADDONS = [
  { id: "quick-vac", price: 10, group: "interior", launchPrice: QUICK_VAC_LAUNCH_PRICE },
  { id: "complete-vac", price: 20, group: "interior" },
  { id: "dashboard", price: 10, group: "interior" },
  { id: "cupholder", price: 10, group: "interior" },
  { id: "interior-windows", price: 12, group: "interior" },
  { id: "floor-mats", price: 10, group: "interior" },
  { id: "bug-removal", price: 10, group: "exterior" },
  { id: "wheel-tire", price: 20, group: "exterior" },
] as const;

/** Bundle-only include lines that are not sold as standalone add-ons. */
export const DETAIL_BUNDLE_ONLY = ["door-panel", "trunk-vac"] as const;

export const DETAIL_BUNDLES = [
  {
    id: "quick-splash-refresh",
    price: 19.99,
    save: 0,
    memberDiscount: 0.05,
    memberPrice: 18.99,
    popular: false,
    includes: ["quick-vac", "dashboard"] as const,
  },
  {
    id: "shine-go-touch",
    price: 29.99,
    save: 2.01,
    memberDiscount: 0.1,
    memberPrice: 26.99,
    popular: false,
    includes: ["quick-vac", "dashboard", "interior-windows"] as const,
  },
  {
    id: "deluxe-detail-boost",
    price: 39.99,
    save: 12.01,
    memberDiscount: 0.15,
    memberPrice: 33.99,
    popular: true,
    includes: ["complete-vac", "dashboard", "cupholder", "interior-windows"] as const,
  },
  {
    id: "ultimate-washup-refresh",
    price: 59.99,
    save: 22.01,
    memberDiscount: 0.2,
    memberPrice: 47.99,
    popular: false,
    includes: ["complete-vac", "dashboard", "cupholder", "interior-windows", "floor-mats", "door-panel", "trunk-vac"] as const,
  },
] as const;

export type DetailAddonId = (typeof DETAIL_ADDONS)[number]["id"];
export type DetailBundleId = (typeof DETAIL_BUNDLES)[number]["id"];
export type DetailIncludeId = DetailAddonId | (typeof DETAIL_BUNDLE_ONLY)[number];

export type DetailLine = {
  id: string;
  kind: "bundle" | "addon";
  listPrice: number;
  charged: number;
  memberDiscounted: boolean;
  memberPct: number;
  launchPromo: boolean;
};

export type DetailQuote = {
  lines: DetailLine[];
  listTotal: number;
  total: number;
  memberSavings: number;
  launchSavings: number;
  pointsEstimate: number;
};

const ADDON_IDS = new Set(DETAIL_ADDONS.map((item) => item.id));
const BUNDLE_IDS = new Set(DETAIL_BUNDLES.map((item) => item.id));

export function detailAddonById(id: string) {
  return DETAIL_ADDONS.find((item) => item.id === id) ?? null;
}

export function detailBundleById(id: string) {
  return DETAIL_BUNDLES.find((item) => item.id === id) ?? null;
}

export function isDetailAddonId(id: string): id is DetailAddonId {
  return ADDON_IDS.has(id as DetailAddonId);
}

export function isDetailBundleId(id: string): id is DetailBundleId {
  return BUNDLE_IDS.has(id as DetailBundleId);
}

export function isExpressMember(tier: Tier, membershipStatus?: string): boolean {
  return tier === "EXPRESS" && (membershipStatus === undefined || membershipStatus === "ACTIVE" || membershipStatus === "PAUSED");
}

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function memberPctLabel(pct: number): string {
  return `${Math.round(pct * 100)}%`;
}

export function quoteDetailOrder(input: {
  bundleId?: string | null;
  addonIds?: readonly string[];
  expressMember: boolean;
  /** When true (default), Quick Vac uses the $7.99 wash launch price before member discount. */
  applyLaunchPromo?: boolean;
}): DetailQuote {
  const applyLaunch = input.applyLaunchPromo !== false;
  const addonIds = [...new Set((input.addonIds ?? []).filter(isDetailAddonId))];
  const lines: DetailLine[] = [];
  let memberSavings = 0;
  let launchSavings = 0;

  const bundle = input.bundleId ? detailBundleById(input.bundleId) : null;
  if (bundle) {
    const charged = input.expressMember ? bundle.memberPrice : bundle.price;
    if (input.expressMember) memberSavings += roundMoney(bundle.price - charged);
    lines.push({
      id: bundle.id,
      kind: "bundle",
      listPrice: bundle.price,
      charged: roundMoney(charged),
      memberDiscounted: input.expressMember,
      memberPct: bundle.memberDiscount,
      launchPromo: false,
    });
  }

  for (const id of addonIds) {
    const addon = detailAddonById(id)!;
    const launchPrice = "launchPrice" in addon ? Number(addon.launchPrice) : NaN;
    const useLaunch = applyLaunch && addon.id === "quick-vac" && Number.isFinite(launchPrice);
    const listPrice = Number(addon.price);
    let charged = useLaunch ? launchPrice : listPrice;
    if (useLaunch) launchSavings += roundMoney(listPrice - charged);
    let memberDiscounted = false;
    if (input.expressMember) {
      const discounted = roundMoney(charged * (1 - DETAIL_ADDON_MEMBER_DISCOUNT));
      memberSavings += roundMoney(charged - discounted);
      charged = discounted;
      memberDiscounted = true;
    }
    lines.push({
      id,
      kind: "addon",
      listPrice,
      charged: roundMoney(charged),
      memberDiscounted,
      memberPct: DETAIL_ADDON_MEMBER_DISCOUNT,
      launchPromo: useLaunch,
    });
  }

  const listTotal = roundMoney(lines.reduce((sum, line) => sum + line.listPrice, 0));
  const total = roundMoney(lines.reduce((sum, line) => sum + line.charged, 0));
  const tier: Tier = input.expressMember ? "EXPRESS" : "REWARDS";
  return {
    lines,
    listTotal,
    total,
    memberSavings: roundMoney(memberSavings),
    launchSavings: roundMoney(launchSavings),
    pointsEstimate: pointsForSpend(total, tier),
  };
}

export function moneyLabel(amount: number): string {
  return `$${formatWholeOrMoney(amount)}`;
}

export function detailSelectionSummary(
  lang: Lang,
  input: { bundleId?: string | null; addonIds?: readonly string[]; nameOf: (id: string) => string },
): string {
  const parts: string[] = [];
  if (input.bundleId && isDetailBundleId(input.bundleId)) parts.push(input.nameOf(input.bundleId));
  for (const id of input.addonIds ?? []) {
    if (isDetailAddonId(id)) parts.push(input.nameOf(id));
  }
  if (parts.length === 0) return lang === "es" ? "Detalle express" : "Express detail";
  return parts.join(" + ");
}
