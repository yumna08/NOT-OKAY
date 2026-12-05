"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, Eye, Shield } from "lucide-react";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import type { ApiResponse } from "@/types/api";
import type { AuthenticatedPlayer } from "@/lib/auth/session";

interface LoginApiData {
  user: AuthenticatedPlayer;
  sessionEstablished: boolean;
}

interface GuestApiData {
  user: { id: string; isGuest: boolean };
}

export function LoginForm({ nextPath }: { nextPath?: string | null }) {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [guestLoading, setGuestLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guestNotice, setGuestNotice] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setGuestNotice(null);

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
    setGuestLoading(true);
    setError(null);
    setGuestNotice(null);

    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      const json = (await res.json()) as ApiResponse<GuestApiData>;

      if (res.ok && !json.error) {
        router.push("/play/mission-01/simulation");
        router.refresh();
        return;
      }

      if (json.error?.code === "ANONYMOUS_AUTH_DISABLED") {
        setGuestNotice(
          "Anonymous Supabase sessions are disabled on this project. You can still explore Mission 01 locally without saving progress."
        );
        setGuestLoading(false);
        return;
      }

      setError(json.error?.message ?? "Unable to start guest session.");
      setGuestLoading(false);
    } catch {
      setError("Network error starting guest session.");
      setGuestLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl sm:p-8">
      <div className="flex items-center gap-2.5 text-violet-300">
        <Shield className="h-5 w-5" />
        <span className="text-xs font-semibold uppercase tracking-wider">
          ECHO: CTRL+HER
        </span>
      </div>

      <h1 className="mt-3 text-2xl font-semibold text-white">Sign in</h1>
      <p className="mt-1 text-sm text-slate-400">
        Sign in with your registered investigator or administrator account.
      </p>

      {error && (
        <div
          role="alert"
          className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <span>{error}</span>
        </div>
      )}

      {guestNotice && (
        <div className="mt-4 space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">
          <p>{guestNotice}</p>
          <Link
            href="/play/mission-01/simulation"
            className="inline-flex items-center gap-1.5 font-semibold text-amber-300 underline hover:text-amber-200"
          >
            Continue to Mission 01 (Local Guest Mode)
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-medium text-slate-300"
          >
            Email
          </label>
          <input
            id="login-email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="investigator@example.com"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="login-password"
            className="block text-xs font-medium text-slate-300"
          >
            Password
          </label>
          <input
            id="login-password"
            type="password"
            autoComplete="current-password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter your password"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
          />
        </div>

        <button
          type="submit"
          disabled={loading || guestLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-60"
        >
          {loading ? "Signing in..." : "Sign In"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="mt-5 border-t border-slate-800 pt-5 space-y-3">
        <button
          type="button"
          onClick={handleGuestLogin}
          disabled={loading || guestLoading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-600 hover:bg-slate-800 disabled:opacity-60"
        >
          <Eye className="h-4 w-4 text-slate-400" />
          {guestLoading ? "Starting guest mode..." : "Continue as Guest (Mission 01 Only)"}
        </button>

        <p className="text-center text-xs text-slate-400">
          Need an account?{" "}
          <Link
            href="/register"
            className="font-medium text-violet-300 hover:text-violet-200"
          >
            Create a player account
          </Link>
        </p>
      </div>
    </div>
  );
}
