import type { TicketKind, TicketStatus } from "@/lib/constants";
import { prisma } from "./db";
import { ApiError } from "./errors";
import { logEvent } from "./customers";
import { serializeTicket } from "./serialize";

const STATUSES = new Set(["NEW", "IN_PROGRESS", "DONE", "OPEN"]);
const KINDS = new Set(["supply", "alert", "detail", "save", "cancel"]);

export async function listTickets(filters: { status?: string | null; kind?: string | null; customerSlug?: string | null }) {
  const status = filters.status || undefined;
  const kind = filters.kind || undefined;
  if (status && !STATUSES.has(status)) throw new ApiError(400, "INVALID");
  if (kind && !KINDS.has(kind)) throw new ApiError(400, "INVALID");

  let customerId: string | undefined;
  if (filters.customerSlug) {
    const customer = await prisma.customer.findUnique({ where: { slug: filters.customerSlug } });
    if (!customer) throw new ApiError(404, "NOT_FOUND");
    customerId = customer.id;
  }

  const tickets = await prisma.ticket.findMany({
    where: {
      archived: false,
      ...(kind ? { kind: kind as TicketKind } : {}),
      ...(customerId ? { customerId } : {}),
      ...(status === "OPEN" ? { status: { not: "DONE" } } : status ? { status } : {}),
    },
    include: { assignee: true, customer: { select: { slug: true } } },
    orderBy: { createdAt: "desc" },
  });
  const openCount = await prisma.ticket.count({ where: { archived: false, status: { not: "DONE" } } });
  return { tickets: tickets.map(serializeTicket), openCount };
}

export async function updateTicket(publicId: string, input: { status?: "IN_PROGRESS" | "DONE"; assigneeId?: string }) {
  const ticket = await prisma.ticket.findUnique({
    where: { publicId },
    include: { assignee: true, customer: { select: { slug: true } } },
  });
  if (!ticket || ticket.archived) throw new ApiError(404, "NOT_FOUND");

  let assigneeId = ticket.assigneeId;
  if (input.assigneeId) {
    const staff = await prisma.staffMember.findFirst({ where: { id: input.assigneeId, active: true } });
    if (!staff) throw new ApiError(400, "INVALID");
    if (ticket.status === "DONE") throw new ApiError(400, "INVALID_TRANSITION");
    assigneeId = staff.id;
  }

  let status = ticket.status as TicketStatus;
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

  const updated = await prisma.ticket.update({
    where: { id: ticket.id },
    data: { status, assigneeId },
    include: { assignee: true, customer: { select: { slug: true } } },
  });

  if (ticket.status !== status && status === "IN_PROGRESS") {
    await logEvent({
      type: "ticket",
      customerId: ticket.customerId,
      message: `Ticket ${publicId} claimed by ${updated.assignee?.name ?? "Staff"} -> Customer notified.`,
    });
  }
  if (ticket.status !== status && status === "DONE") {
    await logEvent({
      type: "ticket",
      customerId: ticket.customerId,
      message: `Ticket ${publicId} marked Completed.`,
    });
  }
  return serializeTicket(updated);
}

export async function clearDoneTickets() {
  const result = await prisma.ticket.updateMany({
    where: { status: "DONE", archived: false },
    data: { archived: true },
  });
  return { cleared: result.count };
}

export async function listStaff() {
  const staff = await prisma.staffMember.findMany({ where: { active: true }, orderBy: { name: "asc" } });
  return staff.map((member) => ({ id: member.id, name: member.name, role: member.role }));
}
