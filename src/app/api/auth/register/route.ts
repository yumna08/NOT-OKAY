import { handleRegisterPost } from "@/lib/auth/auth-handlers";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  return handleRegisterPost(request, { createSupabase: createClient });
}
