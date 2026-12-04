import { getAuthContext, GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import { apiOk } from "@/lib/validation/api-response";

export async function GET() {
  const ctx = await getAuthContext();

  if (!ctx.isAuthenticated) {
    return apiOk({
      authenticated: false,
      user: null,
      guestPolicy: GUEST_ACCESS_POLICY,
    });
  }

  return apiOk({
    authenticated: true,
    user: ctx.player,
    guestPolicy: GUEST_ACCESS_POLICY,
  });
}
