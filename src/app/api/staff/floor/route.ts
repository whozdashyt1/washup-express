import { floorSnapshot } from "@/server/bays";
import { withFloor } from "@/server/staffAuth";

export const dynamic = "force-dynamic";

export function GET(request: Request) {
  return withFloor(request, async (floor) => ({ ...(await floorSnapshot()), manager: floor.manager, me: floor.staffId }));
}
