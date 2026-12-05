import { getAuthContext } from "@/lib/auth/session";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { aiHintRequestSchema } from "@/lib/validation/schemas";
import { generateSmartLearningHint } from "@/services/ai.service";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  const userId = ctx.isAuthenticated ? ctx.player.id : null;

  const rl = checkRateLimit(
    getRateLimitKey("ai:hint", request, userId),
    15,
    60_000
  );
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many AI hint requests. Please wait a moment and try reading the EchoSpace clues.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const parsed = await parseJsonBody(request, aiHintRequestSchema);
  if (!parsed.ok) return parsed.response;

  const isGuest = ctx.isAuthenticated ? ctx.player.isGuest : false;
  const result = await generateSmartLearningHint({
    userId,
    options: { isGuest },
    input: parsed.data,
  });

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
