import { handleAdminStatusGet } from "@/lib/auth/auth-handlers";
import { createClient } from "@/lib/supabase/server";

export async function GET() {
  return handleAdminStatusGet({ createSupabase: createClient });
}
