import { ok } from "@/server/http";
import { sql } from "@/server/db";
import { clockedStaffId } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const staffId = await clockedStaffId(request);
  if (!staffId) return ok({ shift: null });
  const rows = await sql<{ id: string; name: string; role: string }>("select id, name, role from staff_members where id = $1", [staffId]);
  const row = rows[0];
  return ok({ shift: row ? { id: String(row.id), name: String(row.name), role: String(row.role) } : null });
}
