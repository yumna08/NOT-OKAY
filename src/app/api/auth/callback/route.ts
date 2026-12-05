import { NextResponse } from "next/server";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { ensurePlayerProfile } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const code = url.searchParams.get("code");
  const nextPath = sanitizeRedirectPath(url.searchParams.get("next"), "/dashboard");

  if (!code) {
    return NextResponse.redirect(
      new URL("/login?error=confirmation_missing", url.origin)
    );
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error || !data.user) {
      return NextResponse.redirect(
        new URL("/login?error=confirmation_failed", url.origin)
      );
    }

    try {
      await ensurePlayerProfile(supabase, data.user);
    } catch {
      await supabase.auth.signOut().catch(() => {});
      return NextResponse.redirect(
        new URL("/login?error=profile_init_failed", url.origin)
      );
    }

    return NextResponse.redirect(new URL(nextPath, url.origin));
  } catch {
    return NextResponse.redirect(
      new URL("/login?error=confirmation_failed", url.origin)
    );
  }
}
