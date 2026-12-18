import { bayItemLabel } from "@/lib/constants";
import { newId, sql } from "./db";
import { ApiError } from "./errors";
import { hashPassword, verifyPassword } from "./password";
import type { Row } from "./serialize";

export type LoadCandidate = { id: string; clockedInAt: string; activeBays: number; lastAssigned: string };

export function pickAttendant(candidates: LoadCandidate[]): string | null {
  if (candidates.length === 0) return null;
  const ranked = [...candidates].sort(
    (a, b) => a.activeBays - b.activeBays || a.lastAssigned.localeCompare(b.lastAssigned) || a.clockedInAt.localeCompare(b.clockedInAt) || a.id.localeCompare(b.id),
  );
  return ranked[0]?.id ?? null;
}

function text(row: Row, key: string): string {
  const value = row[key];
  return value == null ? "" : String(value);
}

async function loadCandidates(): Promise<LoadCandidate[]> {
  const rows = await sql<Row>(
    `select s.id, s.clocked_in_at,
        (select count(*) from bay_sessions b where b.staff_id = s.id and b.status in ('ACTIVE', 'DEPARTED')) as active_bays,
        (select max(created_at) from bay_sessions b where b.staff_id = s.id) as last_assigned
     from staff_members s
     where s.active = true and s.clocked_in_at is not null
     order by s.clocked_in_at asc`,
  );
  return rows.map((row) => ({
    id: text(row, "id"),
    clockedInAt: new Date(String(row.clocked_in_at)).toISOString(),
    activeBays: Number(row.active_bays ?? 0),
    lastAssigned: row.last_assigned ? new Date(String(row.last_assigned)).toISOString() : "",
  }));
}

async function claimAttendant(): Promise<string | null> {
  return pickAttendant(await loadCandidates());
}

export async function assignWaiting(): Promise<void> {
  const waiting = await sql<Row>(
    `select id from bay_sessions where status = 'ACTIVE' and staff_id is null order by created_at asc`,
  );
  for (const row of waiting) {
    const staffId = await claimAttendant();
    if (!staffId) return;
    await sql(`update bay_sessions set staff_id = $2, updated_at = now() where id = $1 and staff_id is null`, [row.id, staffId]);
  }
}

export async function findStaffByCode(code: string): Promise<Row | null> {
  const rows = await sql<Row>("select * from staff_members where active = true and code_hash <> '' order by name asc");
  for (const row of rows) {
    if (await verifyPassword(code, text(row, "code_hash"))) return row;
  }
  return null;
}

export async function clockIn(staffId: string): Promise<void> {
  await sql(`update staff_members set clocked_in_at = now() where id = $1 and active = true`, [staffId]);
  await assignWaiting();
}

export async function clockOut(staffId: string): Promise<void> {
  await sql(`update staff_members set clocked_in_at = null where id = $1`, [staffId]);
}

async function openSession(customerId: string): Promise<Row | null> {
  const rows = await sql<Row>(
    `select * from bay_sessions where customer_id = $1 and status in ('ACTIVE', 'DEPARTED') order by created_at desc limit 1`,
    [customerId],
  );
  return rows[0] ?? null;
}

export async function checkIn(customerId: string, bay: number): Promise<Row> {
  const existing = await openSession(customerId);
  if (existing && text(existing, "status") === "ACTIVE") {
    await sql(`update customers set selected_bay = $2, is_parked = true, updated_at = now() where id = $1`, [customerId, bay]);
    const rows = await sql<Row>(`update bay_sessions set bay = $2, updated_at = now() where id = $1 returning *`, [existing.id, bay]);
    return rows[0];
  }
  if (existing && text(existing, "status") === "DEPARTED") {
    throw new ApiError(409, "BAY_CLEANUP");
  }
  const staffId = await claimAttendant();
  await sql(`update customers set selected_bay = $2, is_parked = true, updated_at = now() where id = $1`, [customerId, bay]);
  const rows = await sql<Row>(
    `insert into bay_sessions (id, customer_id, bay, staff_id, status) values ($1, $2, $3, $4, 'ACTIVE') returning *`,
    [newId(), customerId, bay, staffId],
  );
  return rows[0];
}

export async function loanItem(customerId: string, bay: number, itemKey: string): Promise<void> {
  let session = await openSession(customerId);
  if (!session || text(session, "status") !== "ACTIVE") {
    session = await checkIn(customerId, bay);
  }
  const label = bayItemLabel(itemKey);
  await sql(`insert into bay_items (id, session_id, item_key, label, status) values ($1, $2, $3, $4, 'OUT')`, [
    newId(),
    session.id,
    itemKey,
    label,
  ]);
}

export async function departSession(sessionId: string): Promise<Row> {
  const rows = await sql<Row>(
    `update bay_sessions set status = 'DEPARTED', departed_at = coalesce(departed_at, now()), updated_at = now()
     where id = $1 and status = 'ACTIVE' returning *`,
    [sessionId],
  );
  if (rows[0]) return rows[0];
  const current = await sql<Row>("select * from bay_sessions where id = $1", [sessionId]);
  if (!current[0]) throw new ApiError(404, "NOT_FOUND");
  return current[0];
}

export async function departByPlate(plate: string): Promise<Row | null> {
  const normalized = plate.trim().toUpperCase();
  const rows = await sql<Row>(
    `select b.id from bay_sessions b
     join customers c on c.id = b.customer_id
     where b.status = 'ACTIVE' and c.is_sample = false and upper(c.plate) = $1
     order by b.created_at desc limit 1`,
    [normalized],
  );
  if (!rows[0]) return null;
  return departSession(text(rows[0], "id"));
}

export async function reassignSession(sessionId: string, staffId: string): Promise<void> {
  const staff = await sql<Row>("select id from staff_members where id = $1 and active = true and clocked_in_at is not null", [staffId]);
  if (!staff[0]) throw new ApiError(400, "NOT_ON_SHIFT");
  const updated = await sql(
    `update bay_sessions set staff_id = $2, updated_at = now() where id = $1 and status in ('ACTIVE', 'DEPARTED') returning id`,
    [sessionId, staffId],
  );
  if (updated.length === 0) {
    const existing = await sql<Row>("select id from bay_sessions where id = $1", [sessionId]);
    if (!existing[0]) throw new ApiError(404, "NOT_FOUND");
  }
}

export async function leaveTip(customerId: string, amountCents: number): Promise<void> {
  if (amountCents < 100 || amountCents > 10000) throw new ApiError(400, "TIP_AMOUNT");
  const session = await openSession(customerId);
  if (!session) throw new ApiError(404, "NO_BAY");
  const staffId = text(session, "staff_id");
  if (!staffId) throw new ApiError(400, "NO_ATTENDANT");
  await sql(
    `insert into tips (id, session_id, staff_id, customer_id, amount_cents) values ($1, $2, $3, $4, $5)`,
    [newId(), session.id, staffId, customerId, amountCents],
  );
}

export async function saveChecklist(sessionId: string, items: { id: string; status: "RETURNED" | "MISSING"; note: string }[]): Promise<void> {
  const sessionRows = await sql<Row>("select * from bay_sessions where id = $1", [sessionId]);
  const session = sessionRows[0];
  if (!session) throw new ApiError(404, "NOT_FOUND");
  if (text(session, "status") === "ACTIVE") throw new ApiError(400, "NEED_DEPART");
  if (text(session, "status") === "CLOSED") return;
  const owned = await sql<Row>("select * from bay_items where session_id = $1", [sessionId]);
  const byId = new Map(items.map((item) => [item.id, item]));
  const missing: { key: string; label: string; note: string }[] = [];
  for (const row of owned) {
    const choice = byId.get(text(row, "id"));
    if (!choice) throw new ApiError(400, "CHECKLIST");
    const note = choice.note.trim();
    if (choice.status === "MISSING" && note.length < 2) throw new ApiError(400, "NEED_NOTE");
    await sql(`update bay_items set status = $2, note = $3 where id = $1`, [row.id, choice.status, choice.status === "MISSING" ? note : ""]);
    if (choice.status === "MISSING") missing.push({ key: text(row, "item_key"), label: text(row, "label"), note });
  }
  await sql(`update bay_sessions set status = 'CLOSED', closed_at = now(), updated_at = now() where id = $1`, [sessionId]);
  if (missing.length > 0) {
    await sql(`insert into customer_notices (id, customer_id, session_id, kind, body) values ($1, $2, $3, 'missing', $4)`, [
      newId(),
      session.customer_id,
      sessionId,
      JSON.stringify({ items: missing }),
    ]);
  }
}

type ItemDTO = { id: string; key: string; label: string; status: string; note: string };
type NoticeDTO = { id: string; items: { key: string; label: string; note: string }[]; createdAt: string };

function mapItem(row: Row): ItemDTO {
  return { id: text(row, "id"), key: text(row, "item_key"), label: text(row, "label"), status: text(row, "status"), note: text(row, "note") };
}

async function sessionView(row: Row) {
  const items = await sql<Row>("select * from bay_items where session_id = $1 order by created_at asc", [row.id]);
  const tips = await sql<Row>("select coalesce(sum(amount_cents), 0) as cents from tips where session_id = $1", [row.id]);
  const attendantId = text(row, "staff_id");
  let attendant: { id: string; name: string } | null = null;
  if (attendantId) {
    const staff = await sql<Row>("select id, name from staff_members where id = $1", [attendantId]);
    if (staff[0]) attendant = { id: text(staff[0], "id"), name: text(staff[0], "name") };
  }
  return {
    id: text(row, "id"),
    bay: Number(row.bay),
    status: text(row, "status"),
    attendant,
    items: items.map(mapItem),
    tipCents: Number(tips[0]?.cents ?? 0),
    createdAt: new Date(String(row.created_at)).toISOString(),
  };
}

export async function customerBay(customerId: string) {
  const row = await openSession(customerId);
  if (!row) return null;
  return sessionView(row);
}

export async function customerNotices(customerId: string): Promise<NoticeDTO[]> {
  const rows = await sql<Row>(
    `select * from customer_notices where customer_id = $1 and read_at is null order by created_at desc`,
    [customerId],
  );
  return rows.map((row) => {
    let items: NoticeDTO["items"] = [];
    try {
      const parsed = JSON.parse(text(row, "body") || "{}") as { items?: NoticeDTO["items"] };
      items = parsed.items ?? [];
    } catch {
      items = [];
    }
    return { id: text(row, "id"), items, createdAt: new Date(String(row.created_at)).toISOString() };
  });
}

export async function dismissNotice(customerId: string, noticeId: string): Promise<void> {
  await sql(`update customer_notices set read_at = now() where id = $1 and customer_id = $2`, [noticeId, customerId]);
}

export async function customerLeave(customerId: string): Promise<void> {
  const session = await openSession(customerId);
  if (!session || text(session, "status") !== "ACTIVE") throw new ApiError(404, "NO_BAY");
  await departSession(text(session, "id"));
}

export async function floorSnapshot() {
  const rosterRows = await sql<Row>(
    `select s.id, s.name, s.role, s.clocked_in_at, s.active, s.code_hash,
        (select count(*) from bay_sessions b where b.staff_id = s.id and b.status = 'ACTIVE') as active_bays,
        (select coalesce(sum(amount_cents), 0) from tips t where t.staff_id = s.id) as tip_cents
     from staff_members s
     order by s.name asc`,
  );
  const sessions = await sql<Row>(
    `select b.*, c.name as customer_name, c.plate
     from bay_sessions b
     join customers c on c.id = b.customer_id
     where b.status in ('ACTIVE', 'DEPARTED') and c.is_sample = false
     order by b.status asc, b.updated_at desc`,
  );
  const views = [];
  for (const row of sessions) {
    views.push({
      ...(await sessionView(row)),
      customerName: text(row, "customer_name"),
      plate: text(row, "plate"),
    });
  }
  return {
    roster: rosterRows.map((row) => ({
      id: text(row, "id"),
      name: text(row, "name"),
      role: text(row, "role"),
      active: row.active === true || row.active === "t" || row.active === 1,
      clockedIn: row.clocked_in_at != null && row.clocked_in_at !== "",
      hasCode: text(row, "code_hash").length > 0,
      activeBays: Number(row.active_bays ?? 0),
      tipCents: Number(row.tip_cents ?? 0),
    })),
    sessions: views,
  };
}

export async function createStaffMember(input: { name: string; role: string; code: string }) {
  const name = input.name.trim();
  const role = input.role.trim() || "Bay Attendant";
  if (name.length < 2) throw new ApiError(400, "NEED_NAME");
  if (input.code.trim().length < 12) throw new ApiError(400, "NEED_CODE");
  const hash = await hashPassword(input.code.trim());
  try {
    await sql(`insert into staff_members (id, name, role, code_hash, active) values ($1, $2, $3, $4, true)`, [newId(), name, role, hash]);
  } catch {
    throw new ApiError(409, "NAME_TAKEN");
  }
}

export async function updateStaffMember(id: string, input: { name?: string; role?: string; active?: boolean; code?: string }) {
  const existing = await sql<Row>("select * from staff_members where id = $1", [id]);
  if (!existing[0]) throw new ApiError(404, "NOT_FOUND");
  const name = input.name !== undefined ? input.name.trim() : text(existing[0], "name");
  const role = input.role !== undefined ? input.role.trim() : text(existing[0], "role");
  const active = input.active !== undefined ? input.active : existing[0].active === true || existing[0].active === "t";
  let hash = text(existing[0], "code_hash");
  if (input.code !== undefined && input.code.trim()) {
    if (input.code.trim().length < 12) throw new ApiError(400, "NEED_CODE");
    hash = await hashPassword(input.code.trim());
  }
  try {
    await sql(
      `update staff_members set name = $2, role = $3, active = $4, code_hash = $5, clocked_in_at = case when $4 then clocked_in_at else null end where id = $1`,
      [id, name, role || "Bay Attendant", active, hash],
    );
  } catch {
    throw new ApiError(409, "NAME_TAKEN");
  }
}
