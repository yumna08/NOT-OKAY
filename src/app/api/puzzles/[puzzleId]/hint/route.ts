import { requireRegisteredPlayer } from "@/lib/auth/session";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { puzzleHintSchema } from "@/lib/validation/schemas";
import { requestPuzzleHintForPlayer } from "@/services/puzzle.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ puzzleId: string }> }
) {
  try {
    const authResult = await requireRegisteredPlayer();
    if (!authResult.ok) return authResult.response;

    const rl = checkRateLimit(
      getRateLimitKey("puzzles:hint", request, authResult.ctx.player.id),
      20,
      60_000
    );
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        "Too many hint requests. Please wait a moment.",
        429,
        { retryAfterSeconds: rl.retryAfterSeconds }
      );
    }

    const parsed = await parseJsonBody(request, puzzleHintSchema);
    if (!parsed.ok) return parsed.response;

    const { puzzleId } = await context.params;
    const result = await requestPuzzleHintForPlayer(
      puzzleId,
      authResult.ctx.player.id,
      parsed.data.hintIndex,
      { isGuest: false }
    );

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    return apiOk(result.data);
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to retrieve puzzle hint.", 500);
  }
}
