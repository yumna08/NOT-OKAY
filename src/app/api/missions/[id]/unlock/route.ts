import { requireRegisteredPlayer } from "@/lib/auth/session";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { unlockMissionForPlayer } from "@/services/mission.service";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const authResult = await requireRegisteredPlayer();
    if (!authResult.ok) return authResult.response;

    const rl = checkRateLimit(
      getRateLimitKey("missions:unlock", request, authResult.ctx.player.id),
      20,
      60_000
    );
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        "Too many mission unlock requests. Please wait a moment.",
        429,
        { retryAfterSeconds: rl.retryAfterSeconds }
      );
    }

    const { id } = await context.params;
    const result = await unlockMissionForPlayer(
      id,
      authResult.ctx.player.id,
      { isGuest: false }
    );

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    return apiOk(result.data);
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to unlock mission.", 500);
  }
}
