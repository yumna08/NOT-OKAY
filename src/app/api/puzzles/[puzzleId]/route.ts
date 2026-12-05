import { requireRegisteredPlayer } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { getPublicPuzzleForPlayer } from "@/services/puzzle.service";

export async function GET(
  _request: Request,
  context: { params: Promise<{ puzzleId: string }> }
) {
  try {
    const authResult = await requireRegisteredPlayer();
    if (!authResult.ok) return authResult.response;

    const { puzzleId } = await context.params;
    const result = await getPublicPuzzleForPlayer(
      puzzleId,
      authResult.ctx.player.id,
      { isGuest: false }
    );

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    return apiOk(result.data);
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to load puzzle.", 500);
  }
}
