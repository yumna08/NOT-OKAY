import { createClient } from "@/lib/supabase/server";
import { apiError, apiOk } from "@/lib/validation/api-response";

export async function POST() {
  const supabase = await createClient();
  const { error } = await supabase.auth.signOut();

  if (error) {
    return apiError("LOGOUT_FAILED", "Unable to sign out cleanly.", 500);
  }

  return apiOk({ signedOut: true });
}
