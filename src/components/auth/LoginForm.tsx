"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, EyeOff } from "lucide-react";
import { clearLocalGuestPreviewCookie } from "@/components/auth/GuestEntryButton";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import type { AuthenticatedPlayer } from "@/lib/auth/session";
import type { ApiResponse } from "@/types/api";

interface LoginApiData {
  user: AuthenticatedPlayer;
  sessionEstablished: boolean;
}

const CALLBACK_ERROR_MESSAGES: Record<string, string> = {
  confirmation_missing:
    "Email confirmation code was missing or expired. Please sign in again.",
  confirmation_failed:
    "Could not verify that email confirmation link. It may have expired.",
  profile_init_failed:
    "Email verified, but profile initialization failed. Please try signing in again.",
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
  const [error, setError] = useState<string | null>(
    callbackError ? CALLBACK_ERROR_MESSAGES[callbackError] ?? null : null
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;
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
        json.data.user.role === "admin" ? "/admin" : "/cases";
      const target = sanitizeRedirectPath(nextPath, defaultDest);
      router.push(target);
      router.refresh();
    } catch {
      setError("Network error while signing in. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 shadow-[0_0_50px_rgba(91,55,101,0.22)] sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-[#FBF7FA]">
        Sign In
      </h1>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-400/45 bg-rose-950/60 p-3.5 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6A8C4]"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            disabled={loading}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2.5 text-sm text-[#FBF7FA] placeholder:text-[#817382] focus:border-[#D6A8C4] focus:outline-none focus:ring-2 focus:ring-[#9E6899]/40 disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6A8C4]"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="login-password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              required
              disabled={loading}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
              className="w-full rounded-lg border border-[#63476A] bg-[#160F1D] py-2.5 pl-3.5 pr-11 text-sm text-[#FBF7FA] placeholder:text-[#817382] focus:border-[#D6A8C4] focus:outline-none focus:ring-2 focus:ring-[#9E6899]/40 disabled:opacity-60"
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? "Hide password" : "Show password"}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-[#B7A6B8] hover:bg-[#2D1D35] hover:text-[#F3CCDE]"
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
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FBF7FA] shadow-[0_0_20px_rgba(158,104,153,0.28)] transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          {loading ? "Signing In..." : "Sign In"}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </form>

      <p className="mt-5 border-t border-[#63476A]/55 pt-4 text-center text-xs text-[#B7A6B8]">
        Don&apos;t have an account?{" "}
        <Link
          href="/register"
          className="font-semibold text-[#F3CCDE] underline decoration-[#9E6899] underline-offset-4 hover:text-white"
        >
          Create account
        </Link>
      </p>
    </div>
  );
}
