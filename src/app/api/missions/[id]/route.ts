import { getAuthContext } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { getMissionDetailForPlayer } from "@/services/mission.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const ctx = await getAuthContext();
    const result = await getMissionDetailForPlayer(
      id,
      ctx.isAuthenticated ? ctx.player.id : null,
      { isGuest: ctx.isAuthenticated ? ctx.player.isGuest : false }
    );

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    return apiOk(result.data);
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to load mission details.", 500);
  }
}
