import { requireAuth } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { getPublicPuzzleForPlayer } from "@/services/puzzle.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ puzzleId: string }> }
) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;

  const { puzzleId } = await context.params;
  const result = await getPublicPuzzleForPlayer(
    puzzleId,
    authResult.ctx.supabase,
    authResult.ctx.player.id
  );

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
