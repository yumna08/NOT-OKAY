import { requireRegisteredPlayer } from "@/lib/auth/session";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { clueDiscoverySchema } from "@/lib/validation/schemas";
import { recordClueDiscoveryForPlayer } from "@/services/progress.service";

export async function POST(request: Request) {
  try {
    const authResult = await requireRegisteredPlayer();
    if (!authResult.ok) return authResult.response;

    const rl = checkRateLimit(
      getRateLimitKey("progress:clues", request, authResult.ctx.player.id),
      40,
      60_000
    );
    if (!rl.allowed) {
      return apiError(
        "RATE_LIMITED",
        "Too many clue discovery requests. Please slow down.",
        429,
        { retryAfterSeconds: rl.retryAfterSeconds }
      );
    }

    const parsed = await parseJsonBody(request, clueDiscoverySchema);
    if (!parsed.ok) return parsed.response;

    const result = await recordClueDiscoveryForPlayer(
      authResult.ctx.player.id,
      parsed.data,
      { isGuest: false }
    );

    if (!result.ok) {
      return apiError(result.code, result.message, result.status);
    }

    return apiOk(
      result.data,
      result.data.status === "newly_collected" ? 201 : 200
    );
  } catch {
    return apiError("INTERNAL_ERROR", "Unable to record clue discovery.", 500);
  }
}
