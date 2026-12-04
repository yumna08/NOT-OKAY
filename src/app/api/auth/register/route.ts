import { createClient } from "@/lib/supabase/server";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { registerSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const rl = checkRateLimit(getRateLimitKey("auth:register", request), 10, 60_000);
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many registration attempts. Please try again shortly.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const parsed = await parseJsonBody(request, registerSchema);
  if (!parsed.ok) return parsed.response;

  const { email, password, displayName } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      data: {
        display_name: displayName ?? "",
        is_guest: false,
      },
    },
  });

  if (error) {
    const status = error.status && error.status >= 400 ? error.status : 400;
    return apiError(
      "REGISTRATION_FAILED",
      error.message || "Unable to register account.",
      status
    );
  }

  return apiOk(
    {
      user: data.user
        ? {
            id: data.user.id,
            email: data.user.email ?? null,
            displayName: displayName ?? "",
          }
        : null,
      sessionEstablished: Boolean(data.session),
      requiresEmailConfirmation: !data.session,
    },
    201
  );
}
