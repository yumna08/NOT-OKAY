import { getAuthContext } from "@/lib/auth/session";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { aiReflectionRequestSchema } from "@/lib/validation/schemas";
import { generateMissionLearningReflection } from "@/services/ai.service";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  const userId = ctx.isAuthenticated ? ctx.player.id : null;

  const rl = checkRateLimit(
    getRateLimitKey("ai:reflection", request, userId),
    10,
    60_000
  );
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many reflection requests. Please wait a moment.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const parsed = await parseJsonBody(request, aiReflectionRequestSchema);
  if (!parsed.ok) return parsed.response;

  const isGuest = ctx.isAuthenticated ? ctx.player.isGuest : false;
  const result = await generateMissionLearningReflection({
    userId,
    options: { isGuest },
    missionId: parsed.data.missionId,
  });

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
