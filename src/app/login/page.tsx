import { Suspense } from "react";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getAuthContext } from "@/lib/auth/session";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : null;
  const nextPath = rawNext ? sanitizeRedirectPath(rawNext, "/dashboard") : null;

  let existingPlayer: {
    displayName: string;
    email: string | null;
    role: string;
    isGuest: boolean;
  } | null = null;

  try {
    const ctx = await getAuthContext();
    if (ctx.isAuthenticated && !ctx.player.isGuest) {
      existingPlayer = {
        displayName: ctx.player.displayName,
        email: ctx.player.email,
        role: ctx.player.role,
        isGuest: ctx.player.isGuest,
      };
    }
  } catch {
    // Allow login form to render even if profile provisioning or DB schema check fails
  }

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-4">
      {existingPlayer && (
        <div className="w-full rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-100">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-white">
                Already signed in as{" "}
                {existingPlayer.displayName || existingPlayer.email || "Player"}
              </p>
              <p className="mt-0.5 text-emerald-200/80">
                Role: {existingPlayer.role}
              </p>
            </div>
            <LogoutButton />
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              href="/dashboard"
              className="rounded-lg bg-emerald-600 px-3 py-1.5 font-medium text-white hover:bg-emerald-500"
            >
              Open Dashboard
            </Link>
            {existingPlayer.role === "admin" && (
              <Link
                href="/admin"
                className="rounded-lg border border-emerald-400/40 px-3 py-1.5 font-medium text-emerald-100 hover:bg-emerald-500/20"
              >
                Open Admin Console
              </Link>
            )}
          </div>
        </div>
      )}

      <LoginForm nextPath={nextPath} />
    </div>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <Suspense
        fallback={
          <div className="text-sm text-slate-400">Loading sign-in form...</div>
        }
      >
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
