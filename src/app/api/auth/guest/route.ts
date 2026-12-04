import { handleGuestPost } from "@/lib/auth/auth-handlers";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  return handleGuestPost(request, { createSupabase: createClient });
}
