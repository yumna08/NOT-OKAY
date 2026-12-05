import { handleSessionGet } from "@/lib/auth/auth-handlers";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  return handleSessionGet({ createSupabase: createClient });
}
