import { sql } from "./db";
import { serializeEvent, type Row } from "./serialize";

export async function listEvents(owner: string, limit = 30) {
  const take = Math.min(Math.max(limit, 1), 100);
  const events = await sql<Row>(
    `select e.*, coalesce(c.persona, c.slug) as customer_slug
     from wash_assist_events e
     left join customers c on c.id = e.customer_id
     where e.owner_sub = $1
     order by e.created_at desc
     limit $2`,
    [owner, take],
  );
  return events.map(serializeEvent);
}
