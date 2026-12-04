import { handleLogoutPost } from "@/lib/auth/auth-handlers";
import { createClient } from "@/lib/supabase/server";

export async function POST() {
  return handleLogoutPost({ createSupabase: createClient });
}
