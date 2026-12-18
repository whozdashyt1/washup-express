import { detailById, pointsForSpend, rewardById, type AlertId, type DetailId, type Scent, type SupplyId } from "@/lib/constants";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { code, customerLabel, getCustomer, logEvent, nextPublicId } from "./customers";
import { formatLocation, formatTicketTitle } from "@/lib/copy";

type Profile = {
  isParked: boolean;
  selectedBay: number;
  vehicleMake?: string;
  vehicleColor?: string;
  fragranceScent?: Scent;
};

async function applyProfile(slug: string, profile: Profile) {
  const existing = await prisma.customer.findUnique({ where: { slug } });
  if (!existing) throw new ApiError(404, "NOT_FOUND");
  return prisma.customer.update({
    where: { slug },
    data: {
      isParked: profile.isParked,
      selectedBay: profile.selectedBay,
      vehicleMake: profile.vehicleMake?.trim() ?? existing.vehicleMake,
      vehicleColor: profile.vehicleColor?.trim() ?? existing.vehicleColor,
      fragranceScent: profile.fragranceScent ?? existing.fragranceScent,
    },
  });
}

function locationOf(customer: { isParked: boolean; selectedBay: number; vehicleColor: string; vehicleMake: string }): {
  locationKey: string;
  locationParams: Record<string, string>;
} {
  if (customer.isParked) {
    return { locationKey: "bay", locationParams: { bay: String(customer.selectedBay) } };
  }
  return {
    locationKey: "tunnel",
    locationParams: { color: customer.vehicleColor || "Unknown Color", make: customer.vehicleMake || "Vehicle" },
  };
}

export async function placeOrder(
  slug: string,
  order:
    | ({ type: "supply"; supplyId: SupplyId } & Profile)
    | ({ type: "alert"; issue: AlertId } & Profile)
    | ({ type: "detail"; serviceId: DetailId } & Profile),
) {
  const customer = await applyProfile(slug, order);
  if (order.type === "detail" && !customer.isParked) {
    if (!customer.vehicleMake.trim() || !customer.vehicleColor.trim()) {
      throw new ApiError(400, "NEED_VEHICLE");
    }
  }

  const location = locationOf(customer);
  let titleKey = "ticket.alert";
  let titleParams: Record<string, string> = {};
  let priceLabel = "$0.00";
  let paid = false;
  let kind: "supply" | "alert" | "detail" = "alert";
  let pointsAwarded = 0;

  if (order.type === "supply") {
    kind = "supply";
    titleKey = "ticket.supply";
    titleParams = { item: order.supplyId, scent: customer.fragranceScent };
  } else if (order.type === "alert") {
    kind = "alert";
    titleKey = "ticket.alert";
    titleParams = { issue: order.issue };
  } else {
    const detail = detailById(order.serviceId);
    if (!detail) throw new ApiError(400, "INVALID");
    kind = "detail";
    titleKey = "ticket.detail";
    titleParams = { service: detail.id };
    priceLabel = `$${detail.price.toFixed(2)}`;
    paid = true;
    if (customer.enrolled) {
      pointsAwarded = pointsForSpend(detail.price, customer.tier === "EXPRESS" ? "EXPRESS" : "REWARDS");
    }
  }

  const ticket = await prisma.$transaction(async (tx) => {
    if (pointsAwarded > 0 && order.type === "detail") {
      const detail = detailById(order.serviceId)!;
      await tx.customer.update({
        where: { id: customer.id },
        data: { points: { increment: pointsAwarded } },
      });
      await tx.ledgerEntry.create({
        data: {
          customerId: customer.id,
          labelKey: "ledger.detail",
          labelParams: JSON.stringify({
            service: detail.id,
            amount: String(detail.price),
            mult: customer.tier === "EXPRESS" ? "2" : "1",
          }),
          points: pointsAwarded,
        },
      });
    }
    const publicId = await nextPublicId(tx, "T");
    return tx.ticket.create({
      data: {
        publicId,
        kind,
        titleKey,
        titleParams: JSON.stringify(titleParams),
        priceLabel,
        paid,
        locationKey: location.locationKey,
        locationParams: JSON.stringify(location.locationParams),
        customerId: customer.id,
        customerLabel: customerLabel(customer),
        status: "NEW",
      },
      include: { assignee: true, customer: { select: { slug: true } } },
    });
  });

  const englishTitle = formatTicketTitle("en", titleKey, titleParams);
  const englishLocation = formatLocation("en", location.locationKey, location.locationParams);
  await logEvent({
    type: "ticket",
    customerId: customer.id,
    message: `Staff Alert [${ticket.publicId}]: ${englishTitle} at ${englishLocation}${paid ? ` (PAID ${priceLabel})` : ""}`,
    payload: { publicId: ticket.publicId, kind },
  });

  return { customer: await getCustomer(slug), publicId: ticket.publicId, pointsAwarded };
}

export async function redeemReward(slug: string, rewardId: string) {
  const reward = rewardById(rewardId);
  if (!reward) throw new ApiError(400, "INVALID");
  const existing = await prisma.customer.findUnique({ where: { slug } });
  if (!existing) throw new ApiError(404, "NOT_FOUND");
  if (!existing.enrolled) throw new ApiError(400, "ENROLL_REQUIRED");

  const voucherCode = code("RDM");
  await prisma.$transaction(async (tx) => {
    const current = await tx.customer.findUnique({ where: { id: existing.id } });
    if (!current || current.points < reward.cost) {
      throw new ApiError(400, "NEED_POINTS", { missing: reward.cost - (current?.points ?? 0) });
    }
    const updated = await tx.customer.updateMany({
      where: { id: existing.id, points: { gte: reward.cost } },
      data: { points: { decrement: reward.cost } },
    });
    if (updated.count !== 1) throw new ApiError(400, "NEED_POINTS", { missing: reward.cost - current.points });
    await tx.ledgerEntry.create({
      data: {
        customerId: existing.id,
        labelKey: "ledger.redeem",
        labelParams: JSON.stringify({ reward: reward.id }),
        points: -reward.cost,
      },
    });
    await tx.voucher.create({
      data: { customerId: existing.id, titleKey: `reward.${reward.id}`, code: voucherCode },
    });
  });

  await logEvent({
    type: "redeem",
    customerId: existing.id,
    message: `Customer redeemed '${rewardNameEnglish(reward.id)}' (${reward.cost} pts) -> Voucher ${voucherCode}`,
    payload: { code: voucherCode, cost: reward.cost },
  });
  return getCustomer(slug);
}

function rewardNameEnglish(id: string): string {
  if (id === "fragrance") return "Free Air Fragrance Use";
  if (id === "hand-dry") return "Free Associate Hand Dry ($12)";
  if (id === "rims") return "Free Rims Cleaning ($15)";
  if (id === "ultimate") return "Free Ultimate Wash Pass ($25)";
  return id;
}
