import { getAuthContext, GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import { apiOk } from "@/lib/validation/api-response";
import { listMissionsForPlayer } from "@/services/mission.service";

export async function GET() {
  const ctx = await getAuthContext();
  const missions = await listMissionsForPlayer(
    ctx.supabase,
    ctx.isAuthenticated ? ctx.player.id : null
  );

  return apiOk({
    missions,
    authenticated: ctx.isAuthenticated,
    guestPolicy: GUEST_ACCESS_POLICY,
  });
}
