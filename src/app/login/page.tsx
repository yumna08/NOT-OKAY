import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/components/auth/LoginForm";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import { getAuthContext } from "@/lib/auth/session";

export const metadata: Metadata = {
  title: "Sign In",
  description:
    "Sign in to Not Okay or preview Mission 01 as a guest explorer.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : null;
  const nextPath = rawNext ? sanitizeRedirectPath(rawNext, "/dashboard") : null;
  const callbackError =
    typeof params.error === "string" ? params.error : null;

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
    // Allow login form to render cleanly even if DB schema check fails
  }

  return (
    <div className="flex w-full max-w-4xl flex-col items-center gap-4">
      {existingPlayer && (
        <div className="w-full rounded-2xl border border-[#D6A8C4] bg-[#F7EDF3] p-4 text-xs text-[#38263D]">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-semibold text-[#5B3765]">
                Currently signed in as{" "}
                {existingPlayer.displayName || existingPlayer.email || "Player"}
              </p>
              <p className="mt-0.5 text-[#817382]">
                Role: {existingPlayer.role}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/dashboard"
                className="rounded-xl bg-[#5B3765] px-3.5 py-1.5 font-semibold text-white hover:bg-[#9E6899]"
              >
                Open Dashboard
              </Link>
              <Link
                href="/cases"
                className="rounded-xl border border-[#D6A8C4] bg-white px-3.5 py-1.5 font-semibold text-[#5B3765] hover:bg-[#F3CCDE]/40"
              >
                Missions
              </Link>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-white px-3 py-1.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]/40" />
            </div>
          </div>
        </div>
      )}

      <LoginForm nextPath={nextPath} callbackError={callbackError} />
    </div>
  );
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense
          fallback={
            <div className="text-sm text-[#817382]">
              Loading sign-in form...
            </div>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
