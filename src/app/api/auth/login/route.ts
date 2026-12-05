import { handleLoginPost } from "@/lib/auth/auth-handlers";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  return handleLoginPost(request, { createSupabase: createClient });
}
