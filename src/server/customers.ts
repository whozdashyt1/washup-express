import { randomInt } from "node:crypto";
import { SIGNUP_BONUS_POINTS, type Scent } from "@/lib/constants";
import { newId, sql, withTransaction, type QueryFn } from "./db";
import type { Row as CustomerRow } from "./serialize";
import { ApiError } from "./errors";
import { serializeCustomer, summarizeCustomer, type Row } from "./serialize";

const SLUG_ORDER = ["guest-jordan", "rewards-alex", "express-sarah"];

export const TICKET_SELECT = `
  select t.id, t.kind, t.title_key, t.title_params, t.price_label, t.paid, t.location_key, t.location_params,
    t.customer_id, t.customer_label, t.status, t.assignee_id, t.archived, t.created_at, t.updated_at,
    t.public_id, c.owner_sub,
    s.id as staff_id, s.name as staff_name,
    coalesce(c.persona, c.slug) as customer_slug
  from tickets t
  left join staff_members s on s.id = t.assignee_id
  join customers c on c.id = t.customer_id
`;

export function code(prefix: string): string {
  return `${prefix}-${randomInt(1000, 10000)}`;
}

export function storedPublicId(owner: string, visible: string): string {
  return `${owner}:${visible}`;
}

export function visiblePublicId(owner: string, stored: string): string {
  const prefix = `${owner}:`;
  return stored.startsWith(prefix) ? stored.slice(prefix.length) : stored;
}

export async function nextPublicId(query: QueryFn, owner: string, prefix: "T" | "S" | "C"): Promise<string> {
  const rows = await query<{ public_id: string }>(
    `select t.public_id from tickets t join customers c on c.id = t.customer_id where c.owner_sub = $1`,
    [owner],
  );
  const floor = prefix === "T" ? 104 : prefix === "S" ? 199 : 299;
  let max = floor;
  const pattern = new RegExp(`^${prefix}-(\\d+)$`);
  for (const row of rows) {
    const match = visiblePublicId(owner, row.public_id).match(pattern);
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

export async function logEvent(input: {
  type: string;
  message: string;
  owner: string;
  customerId?: string | null;
  payload?: Record<string, unknown>;
}) {
  await sql(
    `insert into wash_assist_events (id, type, message, payload, customer_id, owner_sub) values ($1, $2, $3, $4, $5, $6)`,
    [newId(), input.type, input.message, JSON.stringify(input.payload ?? {}), input.customerId ?? null, input.owner],
  );
}

export async function ownedCustomer(owner: string, persona: string) {
  const rows = await sql<Row>("select * from customers where owner_sub = $1 and persona = $2 and is_sample = false", [owner, persona]);
  return rows[0] ?? null;
}

async function customerBundle(owner: string, persona: string) {
  const customer = await ownedCustomer(owner, persona);
  if (!customer) return null;
  const id = String(customer.id);
  const [ledger, vouchers, tickets, saves] = await Promise.all([
    sql<Row>("select * from ledger_entries where customer_id = $1 order by created_at desc limit 12", [id]),
    sql<Row>("select * from vouchers where customer_id = $1 order by created_at desc", [id]),
    sql<Row>(`${TICKET_SELECT} where t.customer_id = $1 and t.archived = false and c.owner_sub = $2 order by t.created_at desc limit 8`, [id, owner]),
    sql<Row>("select * from annual_save_usages where customer_id = $1", [id]),
  ]);
  return { customer, ledger, vouchers, tickets, saves };
}

export async function getCustomer(owner: string, persona: string) {
  const bundle = await customerBundle(owner, persona);
  if (!bundle) throw new ApiError(404, "NOT_FOUND");
  return serializeCustomer(bundle.customer, bundle.ledger, bundle.vouchers, bundle.tickets, bundle.saves);
}

export async function listCustomers(owner: string) {
  const customers = await sql<Row>("select * from customers where owner_sub = $1 and is_sample = false", [owner]);
  const saves = await sql<Row>(
    `select a.* from annual_save_usages a join customers c on c.id = a.customer_id where c.owner_sub = $1`,
    [owner],
  );
  customers.sort((a, b) => {
    const ai = SLUG_ORDER.indexOf(String(a.persona));
    const bi = SLUG_ORDER.indexOf(String(b.persona));
    return (ai === -1 ? 99 : ai) - (bi === -1 ? 99 : bi);
  });
  return customers.map((customer) => summarizeCustomer(customer, saves.filter((row) => row.customer_id === customer.id)));
}

export async function updateProfile(
  owner: string,
  persona: string,
  input: {
    isParked?: boolean;
    selectedBay?: number;
    vehicleMake?: string;
    vehicleColor?: string;
    fragranceScent?: Scent;
    firstName?: string;
    lastName?: string;
    phone?: string;
    email?: string;
    plate?: string;
    smsConsent?: boolean;
  },
) {
  const row = await ownedCustomer(owner, persona);
  if (!row) throw new ApiError(404, "NOT_FOUND");
  const firstName = input.firstName !== undefined ? input.firstName.trim() : String(row.first_name || "");
  const lastName = input.lastName !== undefined ? input.lastName.trim() : String(row.last_name || "");
  const phone = input.phone !== undefined ? input.phone.replace(/\D/g, "") : String(row.phone || "");
  const email = input.email !== undefined ? input.email.trim().toLowerCase() : String(row.email || "");
  const plate = input.plate !== undefined ? input.plate.trim().toUpperCase() : String(row.plate || "");
  if (input.firstName !== undefined && firstName.length < 1) throw new ApiError(400, "NEED_NAME");
  if (input.lastName !== undefined && lastName.length < 1) throw new ApiError(400, "NEED_NAME");
  if (input.phone !== undefined && phone.length !== 10) throw new ApiError(400, "NEED_CONTACT");
  if (input.email !== undefined && email && !email.includes("@")) throw new ApiError(400, "NEED_CONTACT");
  if (plate.length > 20) throw new ApiError(400, "INVALID");
  if (input.phone !== undefined && phone !== String(row.phone || "")) {
    const taken = await sql<CustomerRow>("select id from customers where is_sample = false and phone = $1 and id <> $2", [phone, row.id]);
    if (taken.length) throw new ApiError(409, "ALREADY_ENROLLED");
  }
  if (input.email !== undefined && email && email !== String(row.email || "").toLowerCase()) {
    const taken = await sql<CustomerRow>("select id from customers where is_sample = false and lower(email) = $1 and id <> $2", [email, row.id]);
    if (taken.length) throw new ApiError(409, "ALREADY_ENROLLED");
  }
  const fullName = `${firstName} ${lastName}`.trim() || String(row.name || "");
  await sql(
    `update customers set is_parked = $2, selected_bay = $3, vehicle_make = $4, vehicle_color = $5, fragrance_scent = $6,
       first_name = $8, last_name = $9, name = $10, phone = $11, email = $12, plate = $13,
       sms_consent = $14, updated_at = now()
     where id = $1 and owner_sub = $7`,
    [
      row.id,
      input.isParked ?? row.is_parked,
      input.selectedBay ?? row.selected_bay,
      input.vehicleMake !== undefined ? input.vehicleMake.trim() : row.vehicle_make,
      input.vehicleColor !== undefined ? input.vehicleColor.trim() : row.vehicle_color,
      input.fragranceScent ?? row.fragrance_scent,
      owner,
      firstName,
      lastName,
      fullName,
      phone,
      email,
      plate,
      input.smsConsent ?? row.sms_consent,
    ],
  );
  return getCustomer(owner, persona);
}

export async function enrollCustomer(owner: string, persona: string, input: { phone: string; plate: string }) {
  const phone = input.phone.trim();
  const plate = input.plate.trim().toUpperCase();
  if (phone.length < 7 || plate.length < 2) throw new ApiError(400, "PHONE_PLATE_REQUIRED");
  const existing = await ownedCustomer(owner, persona);
  if (!existing) throw new ApiError(404, "NOT_FOUND");
  if (existing.enrolled === true) throw new ApiError(409, "ALREADY_ENROLLED");

  const freeWashCode = code("FREE-QS");
  const referral = `WUP-${plate.replace(/[^A-Z0-9]/g, "").slice(0, 8) || "NEW"}`;
  await withTransaction(async (query) => {
    await query(
      `update customers set phone = $2, plate = $3, enrolled = true, tier = 'REWARDS', points = points + $4, free_wash_code = $5, referral_code = $6, updated_at = now()
       where id = $1 and owner_sub = $7`,
      [existing.id, phone, plate, SIGNUP_BONUS_POINTS, freeWashCode, referral, owner],
    );
    await query(`insert into ledger_entries (id, customer_id, label_key, points) values ($1, $2, 'ledger.signup', $3)`, [
      newId(),
      existing.id,
      SIGNUP_BONUS_POINTS,
    ]);
    await query(`insert into vouchers (id, customer_id, title_key, code) values ($1, $2, 'voucher.freeSplash', $3)`, [
      newId(),
      existing.id,
      freeWashCode,
    ]);
  });

  await logEvent({
    type: "enroll",
    owner,
    customerId: String(existing.id),
    message: `New customer enrolled (${plate}) -> +100 pts & single-use Free Quick Splash voucher issued.`,
    payload: { plate, code: freeWashCode },
  });
  return getCustomer(owner, persona);
}
