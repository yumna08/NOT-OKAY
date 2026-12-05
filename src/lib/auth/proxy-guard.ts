import { createServerClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getDb, type AppDatabase } from "../db";
import { getNeonPlayerProfileByUserId } from "../db/profile-repository";

export interface ProxyAuthSupabase {
  auth: {
    getClaims: () => Promise<{
      data: { claims?: { sub?: string } | null } | null;
      error?: unknown;
    }>;
    getUser: () => Promise<{
      data: { user: User | null };
      error: unknown;
    }>;
  };
}

export interface HandleProxyOptions {
  createSupabase?: (
    request: NextRequest,
    onCookiesSet: (
      cookiesToSet: Array<{
        name: string;
        value: string;
        options?: Parameters<NextResponse["cookies"]["set"]>[2];
      }>,
      headers: Record<string, string>
    ) => void
  ) => ProxyAuthSupabase | SupabaseClient;
  db?: AppDatabase;
}

function isProtectedPrefix(pathname: string, prefix: string): boolean {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
}

function buildLoginRedirect(request: NextRequest, nextPath: string): NextResponse {
  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", nextPath);
  return NextResponse.redirect(loginUrl);
}

function defaultCreateSupabase(
  request: NextRequest,
  onCookiesSet: (
    cookiesToSet: Array<{
      name: string;
      value: string;
      options?: Parameters<NextResponse["cookies"]["set"]>[2];
    }>,
    headers: Record<string, string>
  ) => void
) {
  return createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (list, headers) => {
          onCookiesSet(list, headers);
        },
      },
    }
  );
}

/**
 * Verifies session freshness via Supabase Auth and enforces authoritative
 * Neon PostgreSQL admin role checks on `/admin` routes.
 *
 * Fails closed to `/login` when unauthenticated and to `/dashboard` when
 * non-admin, guest, missing profile, or when Neon lookup errors occur.
 */
export async function handleAuthAndAdminProxy(
  request: NextRequest,
  options?: HandleProxyOptions
): Promise<NextResponse> {
  let response = NextResponse.next({ request });

  const createSupabase = options?.createSupabase ?? defaultCreateSupabase;
  const supabase = createSupabase(request, (list, headers) => {
    list.forEach(({ name, value }) => request.cookies.set(name, value));
    response = NextResponse.next({ request });
    list.forEach(({ name, value, options: cookieOpts }) =>
      response.cookies.set(name, value, cookieOpts)
    );
    Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
  });

  const path = request.nextUrl.pathname;
  const isDashboard = isProtectedPrefix(path, "/dashboard");
  const isAdmin = isProtectedPrefix(path, "/admin");

  let claimsSub: string | undefined;
  let hasClaims = false;
  try {
    const { data } = await supabase.auth.getClaims();
    hasClaims = Boolean(data?.claims);
    claimsSub =
      typeof data?.claims?.sub === "string" ? data.claims.sub : undefined;
  } catch {
    hasClaims = false;
  }

  if ((isDashboard || isAdmin) && (!hasClaims || !claimsSub)) {
    return buildLoginRedirect(request, path);
  }

  // Privileged /admin page access verifies live session validity via getUser()
  // so revoked or disabled sessions cannot bypass via cached JWT claims, and
  // resolves authoritative role/guest state strictly from Neon PostgreSQL.
  if (isAdmin) {
    let verifiedUser: User | null = null;
    try {
      const { data: userData, error: userError } = await supabase.auth.getUser();
      if (!userError && userData?.user) {
        verifiedUser = userData.user;
      }
    } catch {
      verifiedUser = null;
    }

    if (!verifiedUser) {
      return buildLoginRedirect(request, path);
    }

    if (Boolean(verifiedUser.is_anonymous)) {
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }

    try {
      const db = options?.db ?? getDb();
      const profile = await getNeonPlayerProfileByUserId(verifiedUser.id, db);
      if (!profile || profile.isGuest || profile.role !== "admin") {
        return NextResponse.redirect(new URL("/dashboard", request.url));
      }
    } catch {
      // Fail closed without exposing database details on infrastructure failures.
      return NextResponse.redirect(new URL("/dashboard", request.url));
    }
  }

  return response;
}
