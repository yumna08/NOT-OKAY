import { requireRegisteredPlayer } from "@/lib/auth/session";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { puzzleSubmitSchema } from "@/lib/validation/schemas";
import { submitPuzzleAnswerForPlayer } from "@/services/puzzle.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ puzzleId: string }> }
) {
  try {
    const authResult = await requireRegisteredPlayer();
    if (!authResult.ok) return authResult.response;

    const rl = checkRateLimit(
      getRateLimitKey("puzzles:submit", request, authResult.ctx.player.id),
      25,
      60_000
    );
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        "Too many puzzle submissions. Please wait a moment.",
        429,
        { retryAfterSeconds: rl.retryAfterSeconds }
      );
    }

    const parsed = await parseJsonBody(request, puzzleSubmitSchema);
    if (!parsed.ok) return parsed.response;

    const { puzzleId } = await context.params;
    const result = await submitPuzzleAnswerForPlayer(
      puzzleId,
      authResult.ctx.player.id,
      parsed.data.answer,
      { isGuest: false }
    );

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    return apiOk(result.data);
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to submit puzzle answer.", 500);
  }
}
