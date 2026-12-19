import { detailById, pointsForSpend, type TicketStatus } from "@/lib/constants";
import { newId, sql } from "./db";
import { ApiError } from "./errors";
import { logEvent, TICKET_SELECT } from "./customers";
import { serializeTicket, type Row } from "./serialize";

function detailAwardAmount(params: Record<string, string>): { amount: number; service: string } {
  const fromAmount = Number(params.amount);
  if (Number.isFinite(fromAmount) && fromAmount > 0) {
    return { amount: fromAmount, service: params.service || params.bundle || params.summary || "detail" };
  }
  const detail = detailById(params.service || "");
  if (detail) return { amount: detail.price, service: detail.id };
  return { amount: 0, service: params.service || "detail" };
}

const STATUSES = new Set(["NEW", "IN_PROGRESS", "DONE", "OPEN"]);
const KINDS = new Set(["supply", "alert", "detail", "save", "cancel"]);

export async function listTickets(filters: { status?: string | null; kind?: string | null; customerSlug?: string | null }) {
  const status = filters.status || undefined;
  const kind = filters.kind || undefined;
  if (status && !STATUSES.has(status)) throw new ApiError(400, "INVALID");
  if (kind && !KINDS.has(kind)) throw new ApiError(400, "INVALID");

  const clauses = ["t.archived = false", "c.is_sample = false"];
  const params: unknown[] = [];
  if (filters.customerSlug) {
    const customer = await sql<Row>("select id from customers where is_sample = false and (persona = $1 or slug = $1)", [filters.customerSlug]);
    if (!customer[0]) throw new ApiError(404, "NOT_FOUND");
    params.push(customer[0].id);
    clauses.push(`t.customer_id = $${params.length}`);
  }
  if (kind) {
    params.push(kind);
    clauses.push(`t.kind = $${params.length}`);
  }
  if (status === "OPEN") clauses.push("t.status <> 'DONE'");
  else if (status) {
    params.push(status);
    clauses.push(`t.status = $${params.length}`);
  }

  const tickets = await sql<Row>(`${TICKET_SELECT} where ${clauses.join(" and ")} order by t.created_at desc`, params);
  const open = await sql<Row>(
    `select t.id from tickets t join customers c on c.id = t.customer_id where t.archived = false and t.status <> 'DONE' and c.is_sample = false`,
  );
  return { tickets: tickets.map(serializeTicket), openCount: open.length };
}

export async function updateTicket(publicId: string, input: { status?: "IN_PROGRESS" | "DONE"; assigneeId?: string }) {
  const found = await sql<Row>(
    `${TICKET_SELECT} where c.is_sample = false and (t.public_id = $1 or t.public_id like $2)`,
    [publicId, `%:${publicId}`],
  );
  const ticket = found[0];
  if (!ticket || ticket.archived === true) throw new ApiError(404, "NOT_FOUND");

  let assigneeId = ticket.assignee_id == null ? null : String(ticket.assignee_id);
  if (input.assigneeId) {
    const staff = await sql<Row>("select id, name from staff_members where id = $1 and active = true", [input.assigneeId]);
    if (!staff[0]) throw new ApiError(400, "INVALID");
    if (ticket.status === "DONE") throw new ApiError(400, "INVALID_TRANSITION");
    assigneeId = String(staff[0].id);
  }

  let status = String(ticket.status) as TicketStatus;
  if (input.status && input.status !== ticket.status) {
    if (ticket.status === "NEW" && input.status === "IN_PROGRESS") {
      if (!assigneeId) throw new ApiError(400, "ASSIGNEE_REQUIRED");
      status = "IN_PROGRESS";
    } else if (ticket.status === "IN_PROGRESS" && input.status === "DONE") {
      status = "DONE";
    } else {
      throw new ApiError(400, "INVALID_TRANSITION");
    }
  }

  await sql(`update tickets set status = $2, assignee_id = $3, updated_at = now() where id = $1`, [ticket.id, status, assigneeId]);
  const updated = (await sql<Row>(`${TICKET_SELECT} where t.id = $1`, [ticket.id]))[0];

  if (ticket.status !== status && status === "IN_PROGRESS") {
    await logEvent({
      type: "ticket",
      owner: String(ticket.owner_sub || ""),
      customerId: String(ticket.customer_id),
      message: `Ticket ${publicId} claimed by ${String(updated.staff_name || "Staff")} -> Customer notified.`,
    });
  }
  if (ticket.status !== status && status === "DONE") {
    const alreadyPaid = ticket.paid === true || ticket.paid === "t" || ticket.paid === 1;
    if (String(ticket.kind) === "detail" && !alreadyPaid) {
      let params: Record<string, string> = {};
      try {
        params = JSON.parse(String(ticket.title_params || "{}")) as Record<string, string>;
      } catch {
        params = {};
      }
      const award = detailAwardAmount(params);
      const customers = await sql<Row>("select id, enrolled, tier from customers where id = $1", [ticket.customer_id]);
      const customer = customers[0];
      const enrolled = customer?.enrolled === true || customer?.enrolled === "t" || customer?.enrolled === 1;
      if (award.amount > 0 && enrolled) {
        const tier = String(customer.tier) === "EXPRESS" ? "EXPRESS" : "REWARDS";
        const points = pointsForSpend(award.amount, tier);
        await sql(`update customers set points = points + $2, updated_at = now() where id = $1`, [customer.id, points]);
        await sql(
          `insert into ledger_entries (id, customer_id, label_key, label_params, points) values ($1, $2, 'ledger.detail', $3, $4)`,
          [
            newId(),
            customer.id,
            JSON.stringify({
              service: award.service,
              amount: String(award.amount),
              mult: tier === "EXPRESS" ? "2" : "1",
            }),
            points,
          ],
        );
      }
      await sql(`update tickets set paid = true, updated_at = now() where id = $1 and paid = false`, [ticket.id]);
    }
    await logEvent({
      type: "ticket",
      owner: String(ticket.owner_sub || ""),
      customerId: String(ticket.customer_id),
      message: `Ticket ${publicId} marked Completed.`,
    });
  }
  return serializeTicket(updated);
}

export async function clearDoneTickets() {
  const cleared = await sql<Row>(
    `update tickets set archived = true, updated_at = now()
     where status = 'DONE' and archived = false
       and customer_id in (select id from customers where is_sample = false)
     returning id`,
  );
  return { cleared: cleared.length };
}

export async function startFresh() {
  const cleared = await sql<Row>(
    `update tickets set archived = true, updated_at = now()
     where archived = false
     returning id`,
  );
  return { cleared: cleared.length };
}

export async function listStaff() {
  const staff = await sql<Row>("select id, name, role from staff_members where active = true order by name asc");
  return staff.map((member) => ({ id: String(member.id), name: String(member.name), role: String(member.role) }));
}
