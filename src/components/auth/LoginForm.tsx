"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock, Shield } from "lucide-react";
import {
  clearLocalGuestPreviewCookie,
  enableLocalGuestPreviewCookie,
} from "@/components/auth/GuestEntryButton";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import type { AuthenticatedPlayer } from "@/lib/auth/session";
import type { ApiResponse } from "@/types/api";

interface LoginApiData {
  user: AuthenticatedPlayer;
  sessionEstablished: boolean;
}

const CALLBACK_ERROR_MESSAGES: Record<string, string> = {
  confirmation_missing:
    "Email confirmation code was missing or expired. Please sign in or request a fresh confirmation link.",
  confirmation_failed:
    "We could not verify that email confirmation link. It may have already been used or expired.",
  profile_init_failed:
    "Email verified, but your player profile could not be initialized yet. Ensure Supabase database migrations are applied.",
};

export function LoginForm({
  nextPath,
  callbackError,
}: {
  nextPath?: string | null;
  callbackError?: string | null;
}) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    callbackError ? CALLBACK_ERROR_MESSAGES[callbackError] ?? null : null
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading || guestLoading) return;
    setLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const json = (await res.json()) as ApiResponse<LoginApiData>;

      if (!res.ok || json.error || !json.data?.sessionEstablished) {
        setError(json.error?.message ?? "Unable to sign in.");
        setLoading(false);
        return;
      }

      clearLocalGuestPreviewCookie();
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem("not_okay_pending_confirmation");
      }

      const defaultDest =
        json.data.user.role === "admin" ? "/admin" : "/dashboard";
      const target = sanitizeRedirectPath(nextPath, defaultDest);
      router.push(target);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  }

  async function handleGuestLogin() {
    if (loading || guestLoading) return;
    setGuestLoading(true);
    setError(null);

    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });

      if (res.ok) {
        clearLocalGuestPreviewCookie();
        router.push("/dashboard");
        router.refresh();
        return;
      }

      // If Supabase anonymous auth is disabled by project settings,
      // route transparently to the dedicated Guest Explorer workspace.
      enableLocalGuestPreviewCookie();
      router.push("/guest");
      router.refresh();
    } catch {
      enableLocalGuestPreviewCookie();
      router.push("/guest");
      router.refresh();
    }
  }

  return (
    <div className="grid w-full max-w-4xl overflow-hidden rounded-3xl border border-[#EADCE7] bg-white shadow-sm md:grid-cols-12">
      {/* Left Brand Panel */}
      <div className="hidden flex-col justify-between bg-[#5B3765] p-8 text-white md:col-span-5 md:flex">
        <div className="space-y-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F3CCDE]">
            <Shield className="h-3.5 w-3.5" />
            Not Okay
          </div>
          <h2 className="text-2xl font-bold leading-snug">
            Resume your digital safety investigations
          </h2>
          <p className="text-xs leading-relaxed text-[#F3CCDE]/85">
            Pick up where you left off across interactive social feeds, evidence
            lockers, and verified decision puzzles.
          </p>
        </div>

        <div className="space-y-2.5 rounded-2xl border border-white/15 bg-white/8 p-4 text-xs text-[#F3CCDE]/90">
          <p className="font-semibold text-white">Protected Investigator Access</p>
          <p className="leading-relaxed">
            Your progress, clues, and mission unlocks stay synced to your
            account. Want to explore first without registering? Enter Guest Mode
            to preview Mission 01 safely.
          </p>
        </div>
      </div>

      {/* Right Login Form */}
      <div className="p-6 sm:p-8 md:col-span-7 md:p-10">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#F3CCDE]/70 px-3 py-1 text-xs font-semibold text-[#5B3765] md:hidden">
          <Shield className="h-3.5 w-3.5 text-[#9E6899]" />
          Not Okay
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#5B3765] md:mt-0">
          Sign in to Not Okay
        </h1>
        <p className="mt-1 text-sm text-[#817382]">
          Enter your credentials to access your dashboard and missions.
        </p>

        {error && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2.5 rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="login-email"
              className="block text-xs font-semibold text-[#38263D]"
            >
              Email Address
            </label>
            <input
              id="login-email"
              type="email"
              autoComplete="email"
              required
              disabled={loading || guestLoading}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="investigator@example.com"
              className="mt-1.5 w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-3.5 py-2.5 text-sm text-[#38263D] placeholder:text-[#817382]/70 focus:border-[#9E6899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F3CCDE] disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[#38263D]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                id="login-password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                required
                disabled={loading || guestLoading}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] py-2.5 pl-3.5 pr-11 text-sm text-[#38263D] placeholder:text-[#817382]/70 focus:border-[#9E6899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F3CCDE] disabled:opacity-60"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#817382] hover:bg-[#F7EDF3] hover:text-[#5B3765]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading || guestLoading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B3765] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#9E6899] disabled:opacity-60"
          >
            <Lock className="h-4 w-4" />
            {loading ? "Signing in..." : "Sign In"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 space-y-3 border-t border-[#EADCE7] pt-5">
          <button
            type="button"
            onClick={handleGuestLogin}
            disabled={loading || guestLoading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#EADCE7] bg-[#F7EDF3] px-4 py-2.5 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F3CCDE]/60 disabled:opacity-60"
          >
            <Eye className="h-4 w-4 text-[#9E6899]" />
            {guestLoading
              ? "Opening guest workspace..."
              : "Continue as Guest (Mission 01 Preview)"}
          </button>

          <p className="text-center text-xs text-[#817382]">
            Don&apos;t have an account yet?{" "}
            <Link
              href="/register"
              className="font-semibold text-[#5B3765] hover:text-[#9E6899]"
            >
              Create a free account
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
