import { GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { apiError, apiOk } from "@/lib/validation/api-response";
import { checkRateLimit, getRateLimitKey } from "@/lib/validation/rate-limit";

export async function POST(request: Request) {
  const rl = checkRateLimit(getRateLimitKey("auth:guest", request), 10, 60_000);
  if (!rl.allowed) {
    return apiError(
      "RATE_LIMITED",
      "Too many guest session requests. Please try again shortly.",
      429,
      { retryAfterSeconds: rl.retryAfterSeconds }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInAnonymously({
    options: {
      data: {
        display_name: "Guest Explorer",
        is_guest: true,
      },
    },
  });

  if (error || !data.user || !data.session) {
    return apiError(
      "ANONYMOUS_AUTH_DISABLED",
      "Supabase anonymous sign-ins are not enabled on this project. Guests can still explore Mission 01 locally without an account.",
      503,
      { guestPolicy: GUEST_ACCESS_POLICY }
    );
  }

  return apiOk(
    {
      user: {
        id: data.user.id,
        isGuest: true,
      },
      guestPolicy: GUEST_ACCESS_POLICY,
    },
    201
  );
}
