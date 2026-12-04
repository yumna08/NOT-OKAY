import { getAuthContext } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { getAuthorizedScenarioForPlayer } from "@/services/mission.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const ctx = await getAuthContext();
  const result = await getAuthorizedScenarioForPlayer(
    id,
    ctx.supabase,
    ctx.isAuthenticated ? ctx.player.id : null
  );

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
