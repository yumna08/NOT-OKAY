import { getAuthContext, GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { listMissionsForPlayer } from "@/services/mission.service";

export async function GET() {
  try {
    const ctx = await getAuthContext();
    const missions = await listMissionsForPlayer(
      ctx.isAuthenticated ? ctx.player.id : null,
      { isGuest: ctx.isAuthenticated ? ctx.player.isGuest : false }
    );

    return apiOk({
      missions,
      authenticated: ctx.isAuthenticated,
      guestPolicy: GUEST_ACCESS_POLICY,
    });
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to load missions.", 500);
  }
}
