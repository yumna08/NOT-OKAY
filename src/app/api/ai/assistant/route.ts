import { getAuthContext } from "@/lib/auth/session";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { aiAssistantRequestSchema } from "@/lib/validation/schemas";
import { askEchoLearningAssistant } from "@/services/ai.service";

export async function POST(request: Request) {
  const ctx = await getAuthContext();
  const userId = ctx.isAuthenticated ? ctx.player.id : null;

  const rl = checkRateLimit(
    getRateLimitKey("ai:assistant", request, userId),
    18,
    60_000
  );
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many learning assistant questions in a short period. Please wait a few seconds.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const parsed = await parseJsonBody(request, aiAssistantRequestSchema);
  if (!parsed.ok) return parsed.response;

  const isGuest = ctx.isAuthenticated ? ctx.player.isGuest : false;
  const result = await askEchoLearningAssistant({
    userId,
    options: { isGuest },
    input: parsed.data,
  });

  if (!result.ok) {
    return apiError(result.code, result.message, result.status);
  }

  return apiOk(result.data);
}
