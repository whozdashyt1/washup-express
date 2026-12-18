import type { SaveReason } from "@/lib/constants";
import type { CustomerDTO } from "@/lib/types";
import { presentOffer, buildSaveOfferSpecs, offerConsumesAnnualTier, offerPausesMembership, type OfferSpec } from "@/lib/retention";

type RetentionView = {
  sessionId: string;
  step: "offer" | "final";
  offerIndex: number;
  reason: string;
  offers: OfferSpec[];
  customer: CustomerDTO;
};
import { prisma } from "./db";
import { ApiError } from "./errors";
import { customerLabel, getCustomer, logEvent, nextPublicId } from "./customers";
import { annualOffers } from "./serialize";

function parseOffers(json: string): OfferSpec[] {
  const parsed = JSON.parse(json) as OfferSpec[];
  return Array.isArray(parsed) ? parsed : [];
}

async function loadSession(slug: string, sessionId: string) {
  const session = await prisma.retentionSession.findUnique({
    where: { id: sessionId },
    include: { customer: true },
  });
  if (!session || session.customer.slug !== slug) throw new ApiError(404, "NOT_FOUND");
  if (session.status !== "OPEN") throw new ApiError(400, "INVALID");
  return session;
}

export async function startRetention(slug: string, reason: SaveReason, now = new Date()) {
  const customer = await prisma.customer.findUnique({ where: { slug }, include: { saveOffers: true } });
  if (!customer) throw new ApiError(404, "NOT_FOUND");
  if (customer.tier !== "EXPRESS" || (customer.membershipStatus !== "ACTIVE" && customer.membershipStatus !== "PAUSED")) {
    throw new ApiError(400, "NOT_MEMBER");
  }

  const usage = annualOffers(customer.saveOffers, now);
  const offers = buildSaveOfferSpecs({
    reason,
    planPriceCents: customer.planPriceCents,
    used: { "50": usage["50"].used, "30": usage["30"].used, "15": usage["15"].used },
  });

  await prisma.retentionSession.updateMany({
    where: { customerId: customer.id, status: "OPEN" },
    data: { status: "CLOSED", step: "closed" },
  });

  const session = await prisma.retentionSession.create({
    data: {
      customerId: customer.id,
      reason,
      offerIndex: 0,
      step: "offer",
      offersJson: JSON.stringify(offers),
      status: "OPEN",
    },
  });

  const view: RetentionView = {
    sessionId: session.id,
    step: "offer",
    offerIndex: 0,
    reason,
    offers,
    customer: await getCustomer(slug),
  };
  return view;
}

export async function declineRetention(slug: string, sessionId: string) {
  const session = await loadSession(slug, sessionId);
  const offers = parseOffers(session.offersJson);
  const nextIndex = session.offerIndex + 1;
  const step: "offer" | "final" = nextIndex < offers.length ? "offer" : "final";
  const updated = await prisma.retentionSession.update({
    where: { id: session.id },
    data: { offerIndex: Math.min(nextIndex, Math.max(offers.length - 1, 0)), step },
  });
  const view: RetentionView = {
    sessionId: updated.id,
    step,
    offerIndex: updated.offerIndex,
    reason: updated.reason,
    offers,
    customer: await getCustomer(slug),
  };
  return view;
}

export async function acceptRetention(slug: string, sessionId: string, newPlate?: string, now = new Date()) {
  const session = await loadSession(slug, sessionId);
  if (session.step !== "offer") throw new ApiError(400, "INVALID");
  const offers = parseOffers(session.offersJson);
  const offer = offers[session.offerIndex];
  if (!offer) throw new ApiError(400, "INVALID");
  const english = presentOffer(offer, "en");

  const ticket = await prisma.$transaction(async (tx) => {
    if (offerConsumesAnnualTier(offer)) {
      await tx.annualSaveUsage.upsert({
        where: { customerId_tierKey: { customerId: session.customerId, tierKey: offer.tierKey } },
        update: { usedAt: now },
        create: { customerId: session.customerId, tierKey: offer.tierKey, usedAt: now },
      });
    }
    const plate = offer.kind === "transfer" && newPlate?.trim() ? newPlate.trim().toUpperCase() : undefined;
    await tx.customer.update({
      where: { id: session.customerId },
      data: {
        membershipStatus: offerPausesMembership(offer) ? "PAUSED" : undefined,
        plate,
        lastRetentionNote: english.title,
      },
    });
    await tx.retentionSession.update({
      where: { id: session.id },
      data: { status: "SAVED", step: "saved" },
    });
    const fresh = await tx.customer.findUniqueOrThrow({ where: { id: session.customerId } });
    const publicId = await nextPublicId(tx, "S");
    return tx.ticket.create({
      data: {
        publicId,
        kind: "save",
        titleKey: "ticket.save",
        titleParams: JSON.stringify({
          offerId: offer.id,
          kind: offer.kind,
          tierKey: offer.tierKey ?? "",
          pct: offer.pct ? String(offer.pct) : "",
          price: offer.price ?? "",
        }),
        priceLabel: "Saved",
        paid: false,
        locationKey: "member",
        locationParams: "{}",
        customerId: fresh.id,
        customerLabel: customerLabel(fresh),
        status: "NEW",
      },
    });
  });

  await logEvent({
    type: "retention",
    customerId: session.customerId,
    message: `Retention Save SUCCESS: Member accepted '${english.title}' (reason: ${session.reason}).`,
    payload: { offerId: offer.id, publicId: ticket.publicId },
  });

  return { customer: await getCustomer(slug), publicId: ticket.publicId, offer };
}

export async function confirmCancellation(slug: string, sessionId: string) {
  const session = await loadSession(slug, sessionId);
  if (session.step !== "final") throw new ApiError(400, "INVALID");

  const ticket = await prisma.$transaction(async (tx) => {
    await tx.customer.update({
      where: { id: session.customerId },
      data: { membershipStatus: "CANCELLED" },
    });
    await tx.retentionSession.update({
      where: { id: session.id },
      data: { status: "CANCELLED", step: "cancelled" },
    });
    const fresh = await tx.customer.findUniqueOrThrow({ where: { id: session.customerId } });
    const publicId = await nextPublicId(tx, "C");
    return tx.ticket.create({
      data: {
        publicId,
        kind: "cancel",
        titleKey: "ticket.cancel",
        titleParams: JSON.stringify({ reason: session.reason }),
        priceLabel: "Action",
        paid: false,
        locationKey: "portal",
        locationParams: "{}",
        customerId: fresh.id,
        customerLabel: customerLabel(fresh),
        status: "NEW",
      },
    });
  });

  await logEvent({
    type: "cancel",
    customerId: session.customerId,
    message: "Membership CANCELLED after declining all 3 save offers. Syncing cancellation to WashAssist.",
    payload: { reason: session.reason, publicId: ticket.publicId },
  });

  return { customer: await getCustomer(slug), publicId: ticket.publicId };
}
