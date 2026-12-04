import { requireAuth } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { unlockMissionForPlayer } from "@/services/mission.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const result = await unlockMissionForPlayer(
    id,
    authResult.ctx.supabase,
    authResult.ctx.player.id
  );

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
