import { getMissionById } from "@/features/echo/services/scenario.service";
import { requireAuth } from "@/lib/auth/session";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { syncProgressSchema } from "@/lib/validation/schemas";
import {
  getPlayerProgressOverview,
  reconcileLocalCluesForPlayer,
} from "@/services/progress.service";

export async function GET(request: Request) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;

  const { searchParams } = new URL(request.url);
  const missionIdParam = searchParams.get("missionId") ?? undefined;

  if (missionIdParam && !getMissionById(missionIdParam)) {
    return apiError(
      "MISSION_NOT_FOUND",
      `Mission "${missionIdParam}" was not found.`,
      404
    );
  }

  const overview = await getPlayerProgressOverview(
    authResult.ctx.supabase,
    authResult.ctx.player.id,
    missionIdParam
  );

  return apiOk(overview);
}

/**
 * Reconciles guest/localStorage clue IDs into the authenticated player's
 * persistent Supabase progress without trusting client scores or flags.
 */
export async function POST(request: Request) {
  const authResult = await requireAuth();
  if (!authResult.ok) return authResult.response;

  const rl = checkRateLimit(
    getRateLimitKey("progress:sync", request, authResult.ctx.player.id),
    20,
    60_000
  );
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many progress sync requests. Please slow down.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const parsed = await parseJsonBody(request, syncProgressSchema);
  if (!parsed.ok) return parsed.response;

  const result = await reconcileLocalCluesForPlayer(
    authResult.ctx.supabase,
    authResult.ctx.player.id,
    parsed.data
  );

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
