import { sql } from "./db";

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function minutesAgo(minutes: number): Date {
  return new Date(Date.now() - minutes * 60 * 1000);
}

function scoped(owner: string, persona: string): string {
  return `${owner}:${persona}`;
}

export async function seed(owner: string) {
  await sql("delete from wash_assist_events where owner_sub = $1", [owner]);
  await sql(
    `delete from tickets where customer_id in (select id from customers where owner_sub = $1)`,
    [owner],
  );
  await sql(`delete from ledger_entries where customer_id in (select id from customers where owner_sub = $1)`, [owner]);
  await sql(`delete from vouchers where customer_id in (select id from customers where owner_sub = $1)`, [owner]);
  await sql(`delete from annual_save_usages where customer_id in (select id from customers where owner_sub = $1)`, [owner]);
  await sql(`delete from retention_sessions where customer_id in (select id from customers where owner_sub = $1)`, [owner]);
  await sql("delete from customers where owner_sub = $1", [owner]);

  await sql(
    `insert into staff_members (id, name, role) values
      ('staff_carlos', 'Josh', 'Lead Associate'),
      ('staff_maya', 'Tony', 'Bay Attendant'),
      ('staff_luis', 'Orlando', 'Site Lead'),
      ('staff_julz', 'Julz', 'Manager'),
      ('staff_manuel', 'Manuel', 'Bay Attendant')
     on conflict (id) do update set name = excluded.name, role = excluded.role`,
  );

  const jordan = scoped(owner, "guest-jordan");
  const alex = scoped(owner, "rewards-alex");
  const sarah = scoped(owner, "express-sarah");

  await sql(
    `insert into customers (
      id, slug, persona, owner_sub, name, phone, plate, vehicle_make, vehicle_color, tier, enrolled, points,
      membership_status, plan_name, plan_price_cents, single_wash_price_cents, monthly_washes,
      referral_code, fragrance_scent, is_parked, selected_bay
    ) values
      ($1, $2, 'guest-jordan', $3, 'Jordan Hale', '', '', '', '', 'NEW', false, 0, 'NONE', '', 0, 0, 0, '', 'Cherry Scent', true, 1),
      ($4, $5, 'rewards-alex', $3, 'Alex Rivera', '832-555-0148', 'TX-RWD221', 'Honda Accord', 'Gray', 'REWARDS', true, 340, 'NONE', '', 0, 0, 0, 'WASH-ALEX', 'New Car Scent', true, 3),
      ($6, $7, 'express-sarah', $3, 'Sarah M.', '832-555-0188', 'TX-WUP8405', 'Toyota Camry', 'White', 'EXPRESS', true, 1420, 'ACTIVE', 'Ultimate WashUp', 3999, 2500, 4, 'WASH-SARAH', 'Cherry Scent', true, 7)`,
    [jordan, jordan, owner, alex, alex, sarah, sarah],
  );

  await sql(
    `insert into ledger_entries (id, customer_id, label_key, label_params, points, created_at) values
      ($1, $2, 'ledger.renewalBonus', '{}', 400, $3),
      ($4, $2, 'ledger.detail', '{"service":"hand-dry","amount":"12","mult":"2"}', 240, $5),
      ($6, $2, 'ledger.dailyVisit', '{}', 25, $7),
      ($8, $2, 'ledger.referralNamed', '{"name":"Marco R."}', 250, $9),
      ($10, $11, 'ledger.singleWash', '{"amount":"20"}', 200, $12),
      ($13, $11, 'ledger.signup', '{}', 100, $14),
      ($15, $11, 'ledger.freeSplash', '{}', 40, $16)`,
    [
      scoped(owner, "led-renewal"),
      sarah,
      hoursAgo(49),
      scoped(owner, "led-detail"),
      hoursAgo(121),
      scoped(owner, "led-visit"),
      hoursAgo(123),
      scoped(owner, "led-referral"),
      hoursAgo(15 * 24),
      scoped(owner, "led-alex-wash"),
      alex,
      hoursAgo(3 * 24 + 2),
      scoped(owner, "led-alex-signup"),
      hoursAgo(14 * 24),
      scoped(owner, "led-alex-splash"),
      hoursAgo(14 * 24 + 3),
    ],
  );

  await sql(
    `insert into vouchers (id, customer_id, title_key, code, created_at) values ($1, $2, 'voucher.airBottle', 'WUP-AIR92', $3)`,
    [scoped(owner, "vch-air"), sarah, hoursAgo(10 * 24)],
  );

  await sql(
    `insert into tickets (
      id, public_id, kind, title_key, title_params, price_label, paid, location_key, location_params,
      customer_id, customer_label, status, assignee_id, created_at
    ) values (
      $1, $2, 'detail', 'ticket.detail',
      '{"service":"deluxe-detail-boost","bundle":"deluxe-detail-boost","addons":"","summary":"Deluxe Detail Boost","amount":"33.99"}',
      '$33.99', true, 'bay', '{"bay":"4"}',
      $3, 'Sarah M. (Express 2x · TX-WUP8405)', 'IN_PROGRESS', 'staff_carlos', $4
    )`,
    [scoped(owner, "tkt-104"), `${owner}:T-104`, sarah, minutesAgo(2)],
  );

  await sql(
    `insert into wash_assist_events (id, type, message, customer_id, owner_sub, created_at) values ($1, 'sync', $2, $3, $4, $5)`,
    [
      scoped(owner, "evt-sync"),
      "WashAssist sync ready: portalv3.wash.me/washup linked for membership billing.",
      sarah,
      owner,
      hoursAgo(1),
    ],
  );

  return { seeded: true as const };
}

export async function ensureDemo(owner: string) {
  const existing = await sql<{ id: string }>("select id from customers where owner_sub = $1 limit 1", [owner]);
  if (existing.length > 0) return;
  try {
    await seed(owner);
  } catch {
    const again = await sql<{ id: string }>("select id from customers where owner_sub = $1 limit 1", [owner]);
    if (again.length === 0) throw new Error("Could not prepare this viewer's demo data");
  }
}
