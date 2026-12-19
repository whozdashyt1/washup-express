import { beforeEach, describe, expect, it } from "vitest";
import { newId, sql } from "@/server/db";
import { enrollCustomer, getCustomer, listCustomers } from "@/server/customers";
import { simulateReferral, simulateRenewal, simulateVisit } from "@/server/loyalty";
import { placeOrder, redeemReward } from "@/server/orders";
import { acceptRetention, confirmCancellation, declineRetention, startRetention } from "@/server/retention";
import { seed } from "@/server/seed";
import { clearDoneTickets, listTickets, updateTicket } from "@/server/tickets";
import { ApiError } from "@/server/errors";
import { updateStaffMember } from "@/server/bays";
import { boothToken, matchBoothCode, normalizeBoothInput } from "@/server/staffAuth";
import { clearAttempt, failAttempt, guardAttempt } from "@/server/throttle";

const OWNER = "user:test";

beforeEach(async () => {
  await seed(OWNER);
});

describe("staff personal codes", () => {
  it("rejects empty or short code updates instead of silently keeping the old hash", async () => {
    await expect(updateStaffMember("staff_carlos", { code: "" })).rejects.toMatchObject({ code: "NEED_CODE" });
    await expect(updateStaffMember("staff_carlos", { code: "tooshort" })).rejects.toMatchObject({ code: "NEED_CODE" });
    await updateStaffMember("staff_carlos", { code: "personal-code-01" });
    const rows = await sql<{ code_hash: string }>("select code_hash from staff_members where id = $1", ["staff_carlos"]);
    expect(rows[0]?.code_hash?.length).toBeGreaterThan(10);
  });
});

describe("booth unlock codes", () => {
  it("only accepts WASHUP_BOOTH_TOKEN and cleans pasted values", () => {
    const previous = process.env.WASHUP_BOOTH_TOKEN;
    delete process.env.WASHUP_BOOTH_TOKEN;
    expect(boothToken()).toBe("");
    expect(matchBoothCode("washup-manager-01")).toBeNull();
    process.env.WASHUP_BOOTH_TOKEN = '  "custom-booth-code" \n';
    expect(boothToken()).toBe("custom-booth-code");
    expect(normalizeBoothInput('\n"custom-booth-code"\r')).toBe("custom-booth-code");
    expect(matchBoothCode("custom-booth-code")).toBe("custom-booth-code");
    expect(matchBoothCode(' "custom-booth-code" ')).toBe("custom-booth-code");
    expect(matchBoothCode("wrong-booth-code!!")).toBeNull();
    process.env.WASHUP_BOOTH_TOKEN = "short";
    expect(boothToken()).toBe("");
    if (previous === undefined) delete process.env.WASHUP_BOOTH_TOKEN;
    else process.env.WASHUP_BOOTH_TOKEN = previous;
  });
});

describe("sign-in lockout", () => {
  it("stops a bucket after repeated failures", async () => {
    const bucket = `test-lock:${Date.now()}`;
    for (let attempt = 0; attempt < 5; attempt += 1) await failAttempt(bucket, 5);
    await expect(guardAttempt(bucket, 5)).rejects.toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
    await clearAttempt(bucket);
    await expect(guardAttempt(bucket, 5)).resolves.toBeUndefined();
  });

  it("stops a customer after twenty orders in the window", async () => {
    const rows = await sql<{ id: string }>("select id from customers where owner_sub = $1 and persona = $2", [OWNER, "express-sarah"]);
    const sarahId = rows[0]?.id;
    expect(sarahId).toBeTruthy();
    for (let attempt = 0; attempt < 20; attempt += 1) {
      await placeOrder(OWNER, "express-sarah", {
        type: "alert",
        issue: "towels",
        isParked: true,
        selectedBay: 7,
      });
    }
    await expect(
      placeOrder(OWNER, "express-sarah", {
        type: "alert",
        issue: "towels",
        isParked: true,
        selectedBay: 7,
      }),
    ).rejects.toMatchObject({ code: "TOO_MANY_ATTEMPTS" });
    await clearAttempt(`order:${sarahId}`);
  });
});

describe("seeded wash club", () => {
  it("loads Sarah's Express account from the prototype", async () => {
    const sarah = await getCustomer(OWNER, "express-sarah");
    expect(sarah.points).toBe(1420);
    expect(sarah.plate).toBe("TX-WUP8405");
    expect(sarah.planPriceCents).toBe(3999);
    expect(sarah.membershipStatus).toBe("ACTIVE");
    expect(sarah.dailyVisitAwarded).toBe(false);
    expect(sarah.ledger.map((entry) => entry.labelKey)).toEqual([
      "ledger.renewalBonus",
      "ledger.detail",
      "ledger.dailyVisit",
      "ledger.referralNamed",
    ]);
    expect(sarah.vouchers[0]?.code).toBe("WUP-AIR92");
    expect(sarah.tickets[0]?.publicId).toBe("T-104");
    expect(sarah.tickets[0]?.status).toBe("IN_PROGRESS");
  });

  it("does not let one viewer read or reset another viewer's demo", async () => {
    await enrollCustomer(OWNER, "guest-jordan", { phone: "832-555-0192", plate: "tx-new26" });
    await seed("user:other");
    const mine = await getCustomer(OWNER, "guest-jordan");
    const theirs = await listCustomers("user:other");
    expect(mine.plate).toBe("TX-NEW26");
    expect(theirs.find((customer) => customer.slug === "guest-jordan")?.enrolled).toBe(false);
    expect(theirs.find((customer) => customer.slug === "guest-jordan")?.plate).toBe("");
    expect((await getCustomer(OWNER, "express-sarah")).points).toBe(1420);
  });
});

describe("loyalty events", () => {
  it("refuses a tunnel visit until the guest enrolls, then pays the 1x rate", async () => {
    await expect(simulateVisit({ owner: OWNER, customerSlug: "guest-jordan" })).rejects.toMatchObject({ code: "ENROLL_REQUIRED" });
    const enrolled = await enrollCustomer(OWNER, "guest-jordan", {
      phone: "832-555-0192",
      plate: "tx-new26",
    });
    expect(enrolled.tier).toBe("REWARDS");
    expect(enrolled.points).toBe(100);
    expect(enrolled.plate).toBe("TX-NEW26");
    expect(enrolled.freeWashCode).toMatch(/^FREE-QS-\d{4}$/);

    const visit = await simulateVisit({ owner: OWNER, customerSlug: "guest-jordan" });
    expect(visit.pointsAwarded).toBe(200);
    expect(visit.customer.points).toBe(300);
    expect(visit.message).toBe("WashAssist POS sync: Non-member paid $20 -> +200 pts (1x rate).");
  });

  it("enforces the Express one-visit cap on the Houston day and resets the next morning", async () => {
    const first = await simulateVisit({ owner: OWNER, customerSlug: "express-sarah", now: new Date("2026-06-15T03:30:00Z") });
    const second = await simulateVisit({ owner: OWNER, customerSlug: "express-sarah", now: new Date("2026-06-15T04:30:00Z") });
    const nextDay = await simulateVisit({ owner: OWNER, customerSlug: "express-sarah", now: new Date("2026-06-15T05:30:00Z") });
    expect(first.pointsAwarded).toBe(25);
    expect(second.pointsAwarded).toBe(0);
    expect(second.message).toContain("0 pts");
    expect(nextDay.pointsAwarded).toBe(25);
    expect(nextDay.customer.points).toBe(1420 + 50);
    expect(nextDay.customer.monthlyWashes).toBe(6);
  });

  it("awards the monthly Express bonus and skips everyone else", async () => {
    await expect(simulateRenewal({ owner: OWNER, customerSlug: "rewards-alex" })).rejects.toBeInstanceOf(ApiError);
    const skipped = await sql<{ message: string }>("select message from wash_assist_events where message like $1", ["%Monthly renewal skipped%"]);
    expect(skipped.length).toBeGreaterThan(0);
    const renewal = await simulateRenewal({ owner: OWNER, customerSlug: "express-sarah" });
    expect(renewal.pointsAwarded).toBe(400);
    expect(renewal.message).toBe("WashAssist Billing Webhook: $39.99 paid -> +400 Express Loyalty points.");
    const referral = await simulateReferral({ owner: OWNER, plate: "TX-WUP8405", source: "webhook" });
    expect(referral.pointsAwarded).toBe(500);
  });

  it("redeems a reward only when the balance covers it", async () => {
    const redeemed = await redeemReward(OWNER, "rewards-alex", "fragrance");
    expect(redeemed.points).toBe(190);
    expect(redeemed.vouchers[0]?.code).toMatch(/^RDM-\d{4}$/);
    await expect(redeemReward(OWNER, "rewards-alex", "ultimate")).rejects.toMatchObject({ code: "NEED_POINTS" });
  });
});

describe("orders and dispatch", () => {
  it("creates a detail request and awards points only after staff completes it", async () => {
    const detail = await placeOrder(OWNER, "express-sarah", {
      type: "detail",
      bundleId: "deluxe-detail-boost",
      addonIds: ["bug-removal"],
      isParked: true,
      selectedBay: 7,
    });
    expect(detail.pointsAwarded).toBe(0);
    expect(detail.customer.points).toBe(1420);
    const queued = await listTickets({ kind: "detail" });
    const detailTicket = queued.tickets.find((item) => item.publicId === detail.publicId);
    expect(detailTicket?.priceLabel).toBe("$42.99");
    expect(detailTicket?.titleParams.summary).toContain("Deluxe Detail Boost");
    expect(detailTicket?.titleParams.summary).toContain("Bug Removal");
    expect(detailTicket?.titleParams.amount).toBe("42.99");
    const staff = await sql<{ id: string }>("select id from staff_members where name = $1", ["Josh"]);
    await updateTicket(detail.publicId, { status: "IN_PROGRESS", assigneeId: staff[0].id });
    await updateTicket(detail.publicId, { status: "DONE" });
    const after = await getCustomer(OWNER, "express-sarah");
    // Member: Deluxe $33.99 + Bug Removal $9.00 = $42.99 → 860 Express points
    expect(after?.points).toBe(2280);
    const supply = await placeOrder(OWNER, "express-sarah", {
      type: "supply",
      supplyId: "fragrance",
      isParked: true,
      selectedBay: 4,
      fragranceScent: "Cherry Scent",
    });
    const queue = await listTickets({ kind: "supply" });
    const ticket = queue.tickets.find((item) => item.publicId === supply.publicId);
    expect(ticket?.locationParams.bay).toBe("4");
    expect(ticket?.titleParams.scent).toBe("Cherry Scent");
    await expect(
      placeOrder(OWNER, "express-sarah", {
        type: "detail",
        addonIds: ["floor-mats"],
        isParked: false,
        selectedBay: 7,
        vehicleMake: " ",
        vehicleColor: "",
      }),
    ).rejects.toMatchObject({ code: "NEED_VEHICLE" });
  });

  it("moves a ticket New -> In Progress -> Done and archives it", async () => {
    const created = await placeOrder(OWNER, "rewards-alex", {
      type: "alert",
      issue: "vacuum",
      isParked: true,
      selectedBay: 3,
    });
    const staff = await sql<{ id: string; name: string }>("select id, name from staff_members where name = $1", ["Josh"]);
    const josh = staff[0];
    expect(josh).toBeTruthy();
    await expect(updateTicket(created.publicId, { status: "DONE" })).rejects.toMatchObject({ code: "INVALID_TRANSITION" });
    const claimed = await updateTicket(created.publicId, { status: "IN_PROGRESS", assigneeId: josh.id });
    expect(claimed.status).toBe("IN_PROGRESS");
    expect(claimed.assignee?.name).toBe("Josh");
    const done = await updateTicket(created.publicId, { status: "DONE" });
    expect(done.status).toBe("DONE");
    await clearDoneTickets();
    const queue = await listTickets({});
    expect(queue.tickets.some((ticket) => ticket.publicId === created.publicId)).toBe(false);
    const stored = await sql<{ archived: boolean }>("select archived from tickets where public_id = $1", [`${OWNER}:${created.publicId}`]);
    expect(stored[0]?.archived).toBe(true);
  });
});

describe("save offer ladder", () => {
  it("cancels only after three declines and alerts staff plus WashAssist", async () => {
    let session = await startRetention(OWNER, "express-sarah", "price");
    expect(session.offers).toHaveLength(3);
    session = await declineRetention(OWNER, "express-sarah", session.sessionId);
    session = await declineRetention(OWNER, "express-sarah", session.sessionId);
    session = await declineRetention(OWNER, "express-sarah", session.sessionId);
    expect(session.step).toBe("final");
    const result = await confirmCancellation(OWNER, "express-sarah", session.sessionId);
    expect(result.customer.membershipStatus).toBe("CANCELLED");
    const ticket = await sql<{ kind: string }>("select kind from tickets where public_id = $1", [`${OWNER}:${result.publicId}`]);
    expect(ticket[0]?.kind).toBe("cancel");
    const event = await sql<{ message: string }>("select message from wash_assist_events where type = 'cancel' limit 1");
    expect(event[0]?.message).toBe("Membership CANCELLED after declining all 3 save offers. Syncing cancellation to WashAssist.");
    await expect(startRetention(OWNER, "express-sarah", "price")).rejects.toMatchObject({ code: "NOT_MEMBER" });
  });

  it("accepts the pause offer and respects a used 50% discount", async () => {
    const pause = await startRetention(OWNER, "express-sarah", "unused");
    expect(pause.offers[0].id).toBe("pause");
    const saved = await acceptRetention(OWNER, "express-sarah", pause.sessionId);
    expect(saved.customer.membershipStatus).toBe("PAUSED");
    expect(saved.customer.annualOffers["50"].used).toBe(false);
    const price = await startRetention(OWNER, "express-sarah", "price");
    const accepted = await acceptRetention(OWNER, "express-sarah", price.sessionId);
    expect(accepted.customer.annualOffers["50"].used).toBe(true);
    const again = await startRetention(OWNER, "express-sarah", "price");
    expect(again.offers[0].id).toBe("alt_50");
  });

  it("offers 50% again after 365 days", async () => {
    const sarah = await sql<{ id: string }>("select id from customers where owner_sub = $1 and persona = 'express-sarah'", [OWNER]);
    await sql(
      "insert into annual_save_usages (id, customer_id, tier_key, used_at) values ($1, $2, '50', $3)",
      [newId(), sarah[0].id, new Date(Date.now() - 400 * 24 * 60 * 60 * 1000)],
    );
    const session = await startRetention(OWNER, "express-sarah", "price");
    expect(session.offers[0].id).toBe("off_50");
  });
});
