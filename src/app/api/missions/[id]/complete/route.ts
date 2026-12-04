import { requireAuth } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { completeMissionForPlayer } from "@/services/progress.service";

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;

  const { id } = await context.params;
  const result = await completeMissionForPlayer(
    authResult.ctx.supabase,
    authResult.ctx.player.id,
    id
  );

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
