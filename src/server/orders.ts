import { rewardById, type AlertId, type Scent, type SupplyId } from "@/lib/constants";
import {
  detailSelectionSummary,
  isDetailAddonId,
  isDetailBundleId,
  isExpressMember,
  quoteDetailOrder,
  type DetailAddonId,
  type DetailBundleId,
} from "@/lib/detailMenu";
import { loanItem } from "./bays";
import { formatLocation, formatTicketTitle, serviceName } from "@/lib/copy";
import { newId, sql, withTransaction } from "./db";
import { ApiError } from "./errors";
import { guardOrder, noteOrder } from "./throttle";
import { code, customerLabel, getCustomer, logEvent, nextPublicId, ownedCustomer, storedPublicId } from "./customers";
import type { Row } from "./serialize";

type Profile = {
  isParked: boolean;
  selectedBay: number;
  vehicleMake?: string;
  vehicleColor?: string;
  fragranceScent?: Scent;
};

function text(row: Row, key: string): string {
  const value = row[key];
  return value == null ? "" : String(value);
}

async function applyProfile(owner: string, persona: string, profile: Profile) {
  const existingRow = await ownedCustomer(owner, persona);
  const existing = existingRow ? [existingRow] : [];
  if (!existing[0]) throw new ApiError(404, "NOT_FOUND");
  const row = existing[0];
  const vehicleMake = profile.vehicleMake !== undefined ? profile.vehicleMake.trim() : text(row, "vehicle_make");
  const vehicleColor = profile.vehicleColor !== undefined ? profile.vehicleColor.trim() : text(row, "vehicle_color");
  const fragrance = profile.fragranceScent ?? text(row, "fragrance_scent");
  const updated = await sql<Row>(
    `update customers set is_parked = $2, selected_bay = $3, vehicle_make = $4, vehicle_color = $5, fragrance_scent = $6, updated_at = now() where id = $1 returning *`,
    [row.id, profile.isParked, profile.selectedBay, vehicleMake, vehicleColor, fragrance],
  );
  return updated[0];
}

function locationOf(customer: Row): { locationKey: string; locationParams: Record<string, string> } {
  if (customer.is_parked === true) {
    return { locationKey: "bay", locationParams: { bay: String(customer.selected_bay) } };
  }
  return {
    locationKey: "tunnel",
    locationParams: { color: text(customer, "vehicle_color") || "Unknown Color", make: text(customer, "vehicle_make") || "Vehicle" },
  };
}

export async function placeOrder(
  owner: string,
  persona: string,
  order:
    | ({ type: "supply"; supplyId: SupplyId } & Profile)
    | ({ type: "alert"; issue: AlertId } & Profile)
    | ({ type: "detail"; bundleId?: DetailBundleId | string; addonIds?: Array<DetailAddonId | string> } & Profile),
) {
  const existing = await ownedCustomer(owner, persona);
  if (!existing) throw new ApiError(404, "NOT_FOUND");
  await guardOrder(String(existing.id));
  const customer = await applyProfile(owner, persona, order);
  if (order.type === "detail" && customer.is_parked !== true) {
    if (!text(customer, "vehicle_make").trim() || !text(customer, "vehicle_color").trim()) {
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
  const tier = text(customer, "tier");

  if (order.type === "supply") {
    kind = "supply";
    titleKey = "ticket.supply";
    titleParams = { item: order.supplyId, scent: text(customer, "fragrance_scent") };
  } else if (order.type === "alert") {
    kind = "alert";
    titleKey = "ticket.alert";
    titleParams = { issue: order.issue };
  } else {
    const bundleId = order.bundleId && isDetailBundleId(order.bundleId) ? order.bundleId : null;
    const addonIds = [...new Set((order.addonIds ?? []).filter(isDetailAddonId))];
    if (!bundleId && addonIds.length === 0) throw new ApiError(400, "INVALID");
    const expressMember = isExpressMember(
      tier === "EXPRESS" ? "EXPRESS" : "REWARDS",
      text(customer, "membership_status") || "ACTIVE",
    );
    const quote = quoteDetailOrder({ bundleId, addonIds, expressMember });
    if (quote.lines.length === 0) throw new ApiError(400, "INVALID");
    const summary = detailSelectionSummary("en", {
      bundleId,
      addonIds,
      nameOf: (id) => serviceName(id, "en"),
    });
    kind = "detail";
    titleKey = "ticket.detail";
    titleParams = {
      summary,
      amount: quote.total.toFixed(2),
      bundle: bundleId ?? "",
      addons: addonIds.join(","),
      service: bundleId || addonIds[0] || "detail",
    };
    priceLabel = `$${quote.total.toFixed(2)}`;
    paid = false;
  }

  const label = customerLabel({ name: text(customer, "name"), tier, plate: text(customer, "plate") });
  let visibleId = "";
  const ticket = await withTransaction(async (query) => {
    const publicId = await nextPublicId(query, owner, "T");
    visibleId = publicId;
    const rows = await query<Row>(
      `insert into tickets (
        id, public_id, kind, title_key, title_params, price_label, paid, location_key, location_params,
        customer_id, customer_label, status
      ) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'NEW') returning *`,
      [
        newId(),
        storedPublicId(owner, publicId),
        kind,
        titleKey,
        JSON.stringify(titleParams),
        priceLabel,
        paid,
        location.locationKey,
        JSON.stringify(location.locationParams),
        customer.id,
        label,
      ],
    );
    return rows[0];
  });

  if (order.type === "supply" && customer.is_parked === true) {
    const itemKey = order.supplyId === "fragrance" ? "freshener" : order.supplyId;
    try {
      await loanItem(String(customer.id), Number(customer.selected_bay), itemKey);
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== "BAY_CLEANUP") throw error;
    }
  }

  const englishTitle = formatTicketTitle("en", titleKey, titleParams);
  const englishLocation = formatLocation("en", location.locationKey, location.locationParams);
  await logEvent({
    type: "ticket",
    owner,
    customerId: String(customer.id),
    message: `Staff Alert [${visibleId}]: ${englishTitle} at ${englishLocation}${paid ? ` (PAID ${priceLabel})` : ""}`,
    payload: { publicId: visibleId, kind },
  });

  await noteOrder(String(customer.id));
  return { customer: await getCustomer(owner, persona), publicId: visibleId, pointsAwarded };
}

export async function redeemReward(owner: string, persona: string, rewardId: string) {
  const reward = rewardById(rewardId);
  if (!reward) throw new ApiError(400, "INVALID");
  const existingRow = await ownedCustomer(owner, persona);
  const existing = existingRow ? [existingRow] : [];
  if (!existing[0]) throw new ApiError(404, "NOT_FOUND");
  if (existing[0].enrolled !== true) throw new ApiError(400, "ENROLL_REQUIRED");

  const voucherCode = code("RDM");
  await withTransaction(async (query) => {
    const current = await query<Row>("select points from customers where id = $1", [existing[0].id]);
    const points = Number(current[0]?.points ?? 0);
    if (!current[0] || points < reward.cost) {
      throw new ApiError(400, "NEED_POINTS", { missing: reward.cost - points });
    }
    const updated = await query<Row>(
      `update customers set points = points - $2, updated_at = now() where id = $1 and points >= $2 returning id`,
      [existing[0].id, reward.cost],
    );
    if (updated.length !== 1) throw new ApiError(400, "NEED_POINTS", { missing: reward.cost - points });
    await query(`insert into ledger_entries (id, customer_id, label_key, label_params, points) values ($1, $2, 'ledger.redeem', $3, $4)`, [
      newId(),
      existing[0].id,
      JSON.stringify({ reward: reward.id }),
      -reward.cost,
    ]);
    await query(`insert into vouchers (id, customer_id, title_key, code) values ($1, $2, $3, $4)`, [
      newId(),
      existing[0].id,
      `reward.${reward.id}`,
      voucherCode,
    ]);
  });

  await logEvent({
    type: "redeem",
    owner,
    customerId: String(existing[0].id),
    message: `Customer redeemed '${rewardNameEnglish(reward.id)}' (${reward.cost} pts) -> Voucher ${voucherCode}`,
    payload: { code: voucherCode, cost: reward.cost },
  });
  return getCustomer(owner, persona);
}

function rewardNameEnglish(id: string): string {
  if (id === "fragrance") return "Free Air Fragrance Use";
  if (id === "hand-dry") return "Free Associate Hand Dry ($12)";
  if (id === "rims") return "Free Rims Cleaning ($15)";
  if (id === "ultimate") return "Free Ultimate Wash Pass ($25)";
  return id;
}
