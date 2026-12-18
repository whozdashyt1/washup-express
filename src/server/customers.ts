import { randomInt } from "node:crypto";
import { SIGNUP_BONUS_POINTS, type Scent } from "@/lib/constants";
import { newId, sql, withTransaction, type QueryFn } from "./db";
import { ApiError } from "./errors";
import { serializeCustomer, summarizeCustomer, type Row } from "./serialize";

const SLUG_ORDER = ["guest-jordan", "rewards-alex", "express-sarah"];

const TICKET_SELECT = `
  select t.*, s.id as staff_id, s.name as staff_name, c.slug as customer_slug
  from tickets t
  left join staff_members s on s.id = t.assignee_id
  join customers c on c.id = t.customer_id
`;

export function code(prefix: string): string {
  return `${prefix}-${randomInt(1000, 10000)}`;
}

export async function nextPublicId(query: QueryFn, prefix: "T" | "S" | "C"): Promise<string> {
  const rows = await query<{ public_id: string }>("select public_id from tickets");
  const floor = prefix === "T" ? 104 : prefix === "S" ? 199 : 299;
  let max = floor;
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  for (const row of rows) {
    const match = row.public_id.match(pattern);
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

export async function logEvent(input: { type: string; message: string; customerId?: string | null; payload?: Record<string, unknown> }) {
  await sql(
    `insert into wash_assist_events (id, type, message, payload, customer_id) values ($1, $2, $3, $4, $5)`,
    [newId(), input.type, input.message, JSON.stringify(input.payload ?? {}), input.customerId ?? null],
  );
}

async function customerBundle(slug: string) {
  const customers = await sql<Row>("select * from customers where slug = $1", [slug]);
  const customer = customers[0];
  if (!customer) return null;
  const id = String(customer.id);
  const [ledger, vouchers, tickets, saves] = await Promise.all([
    sql<Row>("select * from ledger_entries where customer_id = $1 order by created_at desc limit 12", [id]),
    sql<Row>("select * from vouchers where customer_id = $1 order by created_at desc", [id]),
    sql<Row>(`${TICKET_SELECT} where t.customer_id = $1 and t.archived = false order by t.created_at desc limit 8`, [id]),
    sql<Row>("select * from annual_save_usages where customer_id = $1", [id]),
  ]);
  return { customer, ledger, vouchers, tickets, saves };
}

export async function getCustomer(slug: string) {
  const bundle = await customerBundle(slug);
  if (!bundle) throw new ApiError(404, "NOT_FOUND");
  return serializeCustomer(bundle.customer, bundle.ledger, bundle.vouchers, bundle.tickets, bundle.saves);
}

export async function listCustomers() {
  const customers = await sql<Row>("select * from customers");
  const saves = await sql<Row>("select * from annual_save_usages");
  customers.sort((a, b) => {
    const ai = SLUG_ORDER.indexOf(String(a.slug));
    const bi = SLUG_ORDER.indexOf(String(b.slug));
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return customers.map((customer) => summarizeCustomer(customer, saves.filter((row) => row.customer_id === customer.id)));
}

export async function updateProfile(
  slug: string,
  input: { isParked?: boolean; selectedBay?: number; vehicleMake?: string; vehicleColor?: string; fragranceScent?: Scent },
) {
  const existing = await sql<Row>("select * from customers where slug = $1", [slug]);
  if (!existing[0]) throw new ApiError(404, "NOT_FOUND");
  const row = existing[0];
  await sql(
    `update customers set is_parked = $2, selected_bay = $3, vehicle_make = $4, vehicle_color = $5, fragrance_scent = $6, updated_at = now() where slug = $1`,
    [
      slug,
      input.isParked ?? row.is_parked,
      input.selectedBay ?? row.selected_bay,
      input.vehicleMake !== undefined ? input.vehicleMake.trim() : row.vehicle_make,
      input.vehicleColor !== undefined ? input.vehicleColor.trim() : row.vehicle_color,
      input.fragranceScent ?? row.fragrance_scent,
    ],
  );
  return getCustomer(slug);
}

export async function enrollCustomer(slug: string, input: { phone: string; plate: string }) {
  const phone = input.phone.trim();
  const plate = input.plate.trim().toUpperCase();
  if (phone.length < 7 || plate.length < 2) throw new ApiError(400, "PHONE_PLATE_REQUIRED");
  const existing = await sql<Row>("select * from customers where slug = $1", [slug]);
  if (!existing[0]) throw new ApiError(404, "NOT_FOUND");
  if (existing[0].enrolled === true) throw new ApiError(409, "ALREADY_ENROLLED");

  const freeWashCode = code("FREE-QS");
  const referral = `WUP-${plate.replace(/[^A-Z0-9]/g, "").slice(0, 8) || "NEW"}`;
  await withTransaction(async (query) => {
    await query(
      `update customers set phone = $2, plate = $3, enrolled = true, tier = 'REWARDS', points = points + $4, free_wash_code = $5, referral_code = $6, updated_at = now() where id = $1`,
      [existing[0].id, phone, plate, SIGNUP_BONUS_POINTS, freeWashCode, referral],
    );
    await query(`insert into ledger_entries (id, customer_id, label_key, points) values ($1, $2, 'ledger.signup', $3)`, [
      newId(),
      existing[0].id,
      SIGNUP_BONUS_POINTS,
    ]);
    await query(`insert into vouchers (id, customer_id, title_key, code) values ($1, $2, 'voucher.freeSplash', $3)`, [
      newId(),
      existing[0].id,
      freeWashCode,
    ]);
  });

  await logEvent({
    type: "enroll",
    customerId: String(existing[0].id),
    message: `New customer enrolled (${plate}) -> +100 pts & single-use Free Quick Splash voucher issued.`,
    payload: { plate, code: freeWashCode },
  });
  return getCustomer(slug);
}

export { TICKET_SELECT };
