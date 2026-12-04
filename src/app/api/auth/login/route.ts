import { createClient } from "@/lib/supabase/server";
import { apiError, apiOk, parseJsonBody } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";
import { loginSchema } from "@/lib/validation/schemas";

export async function POST(request: Request) {
  const rl = checkRateLimit(getRateLimitKey("auth:login", request), 15, 60_000);
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many login attempts. Please try again shortly.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const parsed = await parseJsonBody(request, loginSchema);
  if (!parsed.ok) return parsed.response;

  const { email, password } = parsed.data;
  const supabase = await createClient();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error || !data.user || !data.session) {
    return apiError(
      "INVALID_CREDENTIALS",
      "Invalid email or password.",
      401
    );
  }

  return apiOk({
    user: {
      id: data.user.id,
      email: data.user.email ?? null,
    },
    sessionEstablished: true,
  });
}
