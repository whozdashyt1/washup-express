import { prisma } from "./db";
import { serializeEvent } from "./serialize";

export async function listEvents(limit = 30) {
  const events = await prisma.washAssistEvent.findMany({
    include: { customer: { select: { slug: true } } },
    orderBy: { createdAt: "desc" },
    take: Math.min(Math.max(limit, 1), 100),
  });
  return events.map(serializeEvent);
}
