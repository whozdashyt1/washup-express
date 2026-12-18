import { sql } from "./db";

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60 * 1000);
}

export async function seed(options?: { ifEmpty?: boolean }) {
  if (options?.ifEmpty) {
    const existing = await sql<{ id: string }>("select id from customers limit 1");
    if (existing.length > 0) {
      console.log("Database already has customers; skipping seed.");
      return { seeded: false as const };
    }
  }

  await sql("delete from wash_assist_events");
  await sql("delete from tickets");
  await sql("delete from ledger_entries");
  await sql("delete from vouchers");
  await sql("delete from annual_save_usages");
  await sql("delete from retention_sessions");
  await sql("delete from customers");
  await sql("delete from staff_members");

  await sql(
    `insert into staff_members (id, name, role) values
      ('staff_carlos', 'Carlos', 'Lead Associate'),
      ('staff_maya', 'Maya', 'Bay Attendant'),
      ('staff_luis', 'Luis', 'Site Lead')`,
  );

  await sql(
    `insert into customers (
      id, slug, name, phone, plate, vehicle_make, vehicle_color, tier, enrolled, points,
      membership_status, plan_name, plan_price_cents, single_wash_price_cents, monthly_washes,
      referral_code, fragrance_scent, is_parked, selected_bay
    ) values
      ('cust_jordan', 'guest-jordan', 'Jordan Hale', '', '', '', '', 'NEW', false, 0, 'NONE', '', 0, 0, 0, '', 'Cherry Scent', true, 1),
      ('cust_alex', 'rewards-alex', 'Alex Rivera', '832-555-0148', 'TX-RWD221', 'Honda Accord', 'Gray', 'REWARDS', true, 340, 'NONE', '', 0, 0, 0, 'WASH-ALEX', 'New Car Scent', true, 3),
      ('cust_sarah', 'express-sarah', 'Sarah M.', '832-555-0188', 'TX-WUP8405', 'Toyota Camry', 'White', 'EXPRESS', true, 1420, 'ACTIVE', 'Ultimate WashUp', 3999, 2500, 4, 'WASH-SARAH', 'Cherry Scent', true, 7)`,
  );

  await sql(
    `insert into ledger_entries (id, customer_id, label_key, label_params, points, created_at) values
      ($1, 'cust_sarah', 'ledger.renewalBonus', '{}', 400, $2),
      ($3, 'cust_sarah', 'ledger.detail', '{"service":"hand-dry","amount":"12","mult":"2"}', 240, $4),
      ($5, 'cust_sarah', 'ledger.dailyVisit', '{}', 25, $6),
      ($7, 'cust_sarah', 'ledger.referralNamed', '{"name":"Marco R."}', 250, $8),
      ($9, 'cust_alex', 'ledger.singleWash', '{"amount":"20"}', 200, $10),
      ($11, 'cust_alex', 'ledger.signup', '{}', 100, $12),
      ($13, 'cust_alex', 'ledger.freeSplash', '{}', 40, $14)`,
    [
      "led_sarah_renewal",
      hoursAgo(49),
      "led_sarah_detail",
      hoursAgo(121),
      "led_sarah_visit",
      hoursAgo(123),
      "led_sarah_referral",
      hoursAgo(15 * 24),
      "led_alex_wash",
      hoursAgo(3 * 24 + 2),
      "led_alex_signup",
      hoursAgo(14 * 24),
      "led_alex_splash",
      hoursAgo(14 * 24 + 3),
    ],
  );

  await sql(
    `insert into vouchers (id, customer_id, title_key, code, created_at) values ('vch_air', 'cust_sarah', 'voucher.airBottle', 'WUP-AIR92', $1)`,
    [hoursAgo(10 * 24)],
  );

  await sql(
    `insert into tickets (
      id, public_id, kind, title_key, title_params, price_label, paid, location_key, location_params,
      customer_id, customer_label, status, assignee_id, created_at
    ) values (
      'tkt_104', 'T-104', 'detail', 'ticket.detail', '{"service":"rims"}', '$15.00', true, 'bay', '{"bay":"4"}',
      'cust_sarah', 'Sarah M. (Express 2x · TX-WUP8405)', 'IN_PROGRESS', 'staff_carlos', $1
    )`,
    [minutesAgo(2)],
  );

  await sql(
    `insert into wash_assist_events (id, type, message, customer_id, created_at) values ($1, 'sync', $2, 'cust_sarah', $3)`,
    ["evt_sync", "WashAssist sync ready: portalv3.wash.me/washup linked for membership billing.", hoursAgo(1)],
  );

  console.log("Seeded WashUp Express (guest-jordan, rewards-alex, express-sarah; staff Carlos, Maya, Luis).");
  return { seeded: true as const };
}
