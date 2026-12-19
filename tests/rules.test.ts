import { describe, expect, it } from "vitest";
import {
  discountPriceLabel,
  houstonDate,
  isOfferLocked,
  memberVisitAward,
  pointsForSpend,
  referralPoints,
} from "@/lib/constants";
import { formatLedger, formatTicketTitle } from "@/lib/copy";
import { quoteDetailOrder } from "@/lib/detailMenu";
import { buildSaveOfferSpecs, offerPausesMembership, presentOffer } from "@/lib/retention";
import { pickAttendant } from "@/server/bays";

const open = { "50": false, "30": false, "15": false };
const used = { "50": true, "30": true, "15": true };

describe("loyalty math", () => {
  it("pays 10 points per dollar and doubles them for Express", () => {
    expect(pointsForSpend(12, "REWARDS")).toBe(120);
    expect(pointsForSpend(12, "EXPRESS")).toBe(240);
    expect(pointsForSpend(15, "EXPRESS")).toBe(300);
  });

  it("caps a member at one awarded visit per day", () => {
    expect(memberVisitAward(false)).toEqual({ points: 25, capped: false });
    expect(memberVisitAward(true)).toEqual({ points: 0, capped: true });
  });

  it("pays the prototype referral bonuses", () => {
    expect(referralPoints("EXPRESS")).toBe(500);
    expect(referralPoints("REWARDS")).toBe(250);
    expect(referralPoints("NEW")).toBe(250);
  });

  it("uses the Houston calendar day for the visit cap", () => {
    expect(houstonDate(new Date("2026-06-15T03:30:00Z"))).toBe("2026-06-14");
    expect(houstonDate(new Date("2026-06-15T05:30:00Z"))).toBe("2026-06-15");
  });
});

describe("retention ladder", () => {
  it("shows three sequential discount offers for a price complaint", () => {
    const offers = buildSaveOfferSpecs({ reason: "price", planPriceCents: 3999, used: open });
    expect(offers.map((offer) => offer.id)).toEqual(["off_50", "off_30", "off_15"]);
    expect(presentOffer(offers[0], "en")).toMatchObject({
      badge: "Save Offer (1x/Year Eligible)",
      title: `Stay for 50% Off Next Month ($${offers[0].price})`,
      actionText: "Claim 50% Off & Stay",
    });
  });

  it("leads with pause, transfer, or a rewash before the discount ladder", () => {
    expect(buildSaveOfferSpecs({ reason: "unused", planPriceCents: 3999, used: open }).map((offer) => offer.id)).toEqual(["pause", "off_50", "off_30"]);
    expect(buildSaveOfferSpecs({ reason: "moving", planPriceCents: 3999, used: open })[0].id).toBe("pause");
    expect(buildSaveOfferSpecs({ reason: "vehicle", planPriceCents: 3999, used: open }).map((offer) => offer.id)).toEqual(["transfer", "off_50", "off_30"]);
    expect(buildSaveOfferSpecs({ reason: "quality", planPriceCents: 3999, used: open }).map((offer) => offer.id)).toEqual(["rewash", "off_50", "off_30"]);
  });

  it("keeps the prototype pause and fallback copy", () => {
    const pause = presentOffer({ id: "pause", kind: "pause" }, "en");
    expect(pause.title).toBe("Pause Your Membership (1–3 Months) — $0/mo");
    expect(pause.actionText).toBe("Pause for 2 Months ($0)");
    expect(offerPausesMembership(pause)).toBe(true);

    const fallback = buildSaveOfferSpecs({ reason: "price", planPriceCents: 3999, used })[2];
    expect(fallback.id).toBe("alt_15");
    expect(presentOffer(fallback, "en").title).toBe("Pause 1 Month Instead ($0/mo)");
    expect(offerPausesMembership(fallback)).toBe(true);
    expect(presentOffer(buildSaveOfferSpecs({ reason: "price", planPriceCents: 3999, used })[0], "en").title).toBe("Downgrade to Quick Splash ($19.99/mo)");
  });

  it("locks each discount for 365 days", () => {
    const now = new Date("2026-12-18T00:00:00Z");
    expect(isOfferLocked(new Date("2026-01-01T00:00:00Z"), now)).toBe(true);
    expect(isOfferLocked(new Date("2025-12-17T00:00:00Z"), now)).toBe(false);
    expect(discountPriceLabel(3999, 30)).toBe(presentOffer(buildSaveOfferSpecs({ reason: "price", planPriceCents: 3999, used: open })[1], "en").price);
  });
});

describe("detail your way pricing", () => {
  it("applies tiered bundle and 10% add-on member discounts", () => {
    const guest = quoteDetailOrder({
      bundleId: "deluxe-detail-boost",
      addonIds: ["bug-removal"],
      expressMember: false,
    });
    expect(guest.total).toBe(49.99);
    expect(guest.memberSavings).toBe(0);

    const member = quoteDetailOrder({
      bundleId: "deluxe-detail-boost",
      addonIds: ["bug-removal"],
      expressMember: true,
    });
    expect(member.total).toBe(42.99);
    expect(member.memberSavings).toBe(7);
    expect(member.lines.find((line) => line.id === "deluxe-detail-boost")?.charged).toBe(33.99);

    const ultimate = quoteDetailOrder({ bundleId: "ultimate-washup-refresh", expressMember: true });
    expect(ultimate.total).toBe(47.99);

    const launch = quoteDetailOrder({ addonIds: ["quick-vac"], expressMember: true });
    expect(launch.total).toBe(7.19);
    expect(launch.launchSavings).toBe(2.01);
  });
});

describe("prototype copy", () => {
  it("renders the seeded English ledger lines", () => {
    expect(formatLedger("en", "ledger.renewalBonus", {})).toBe("Monthly Renewal Bonus (Express 2x)");
    expect(formatLedger("en", "ledger.detail", { service: "hand-dry", amount: "12", mult: "2" })).toBe("Associate Hand Dry ($12 x 2x)");
    expect(formatLedger("en", "ledger.dailyVisit", {})).toBe("Daily Member Visit");
    expect(formatLedger("en", "ledger.referralNamed", { name: "Marco R." })).toBe("Referral Bonus: Marco R.");
    expect(formatLedger("en", "ledger.secondVisit", {})).toBe("2nd Wash Today (Daily 1x/day limit)");
    expect(formatLedger("en", "ledger.singleWash", { amount: "20" })).toBe("Deluxe Detail Single Wash ($20 x 1x)");
    expect(formatLedger("en", "ledger.signup", {})).toBe("WashUp Rewards Sign-Up Bonus");
    expect(formatLedger("en", "ledger.freeSplash", {})).toBe("Quick Splash ($10 x 1x — 1st visit free)");
    expect(formatLedger("en", "ledger.referral", { mult: "2x" })).toBe("Friend Referral Completed (2x)");
    expect(formatLedger("en", "ledger.redeem", { reward: "fragrance" })).toBe("Redeemed: Free Air Fragrance Use");
    expect(formatLedger("en", "ledger.renewalBilling", {})).toBe("Monthly Billing Renewal (2x Express)");
  });

  it("gives the next bay to the clocked-in attendant with the fewest active bays", () => {
    const josh = { id: "josh", clockedInAt: "2026-01-01T10:00:00.000Z", activeBays: 2, lastAssigned: "2026-01-01T12:00:00.000Z" };
    const tony = { id: "tony", clockedInAt: "2026-01-01T10:05:00.000Z", activeBays: 1, lastAssigned: "2026-01-01T11:00:00.000Z" };
    const orlando = { id: "orlando", clockedInAt: "2026-01-01T09:00:00.000Z", activeBays: 1, lastAssigned: "2026-01-01T10:00:00.000Z" };
    expect(pickAttendant([josh, tony, orlando])).toBe("orlando");
    expect(pickAttendant([])).toBeNull();
  });

  it("translates a supply ticket without losing the scent", () => {
    expect(formatTicketTitle("en", "ticket.supply", { item: "fragrance", scent: "Cherry Scent" })).toBe("Supply: Car Air Fragrance — Cherry Scent");
    expect(formatTicketTitle("es", "ticket.alert", { issue: "towels" })).toBe("Alerta: Se necesitan más toallas");
    expect(formatTicketTitle("en", "ticket.detail", { summary: "Deluxe Detail Boost + Bug Removal" })).toBe(
      "Detail Your Way: Deluxe Detail Boost + Bug Removal",
    );
  });
});
