import { ALERTS, DETAILS, LOCATION, PLANS, PLANS_URL, PORTAL_URL, REWARDS, SAVE_REASONS, SCENTS, SUPPLIES } from "@/lib/constants";
import { handle } from "@/server/http";

export const dynamic = "force-dynamic";

export function GET() {
  return handle(async () => ({
    location: LOCATION,
    portalUrl: PORTAL_URL,
    plansUrl: PLANS_URL,
    rewards: REWARDS,
    details: DETAILS,
    supplies: SUPPLIES,
    alerts: ALERTS,
    scents: SCENTS,
    plans: PLANS,
    reasons: SAVE_REASONS,
  }));
}
