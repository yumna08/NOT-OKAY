"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowRight, CheckCircle2, UserPlus } from "lucide-react";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";
import type { ApiResponse } from "@/types/api";

interface RegisterApiData {
  user: {
    id: string;
    email: string | null;
    displayName?: string;
  } | null;
  sessionEstablished: boolean;
  requiresEmailConfirmation: boolean;
}

export function RegisterForm({ nextPath }: { nextPath?: string | null }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null
  );

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setConfirmationMessage(null);

    try {
      const payload: { email: string; password: string; displayName?: string } =
        { email, password };
      if (displayName.trim().length > 0) {
        payload.displayName = displayName.trim();
      }

      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = (await res.json()) as ApiResponse<RegisterApiData>;

      if (!res.ok || json.error || !json.data) {
        const details = Array.isArray(json.error?.details)
          ? (json.error.details as Array<{ message?: string }>)
              .map((d) => d.message)
              .filter(Boolean)
              .join(" ")
          : "";
        setError(
          details || json.error?.message || "Unable to complete registration."
        );
        setLoading(false);
        return;
      }

      if (json.data.sessionEstablished) {
        router.push(sanitizeRedirectPath(nextPath, "/dashboard"));
        router.refresh();
        return;
      }

      setConfirmationMessage(
        "Account created! Check your email to verify your address before signing in."
      );
      setLoading(false);
    } catch {
      setError("Network error while registering. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-slate-900/90 p-6 shadow-2xl sm:p-8">
      <div className="flex items-center gap-2.5 text-violet-300">
        <UserPlus className="h-5 w-5" />
        <span className="text-xs font-semibold uppercase tracking-wider">
          ECHO: CTRL+HER
        </span>
      </div>

      <h1 className="mt-3 text-2xl font-semibold text-white">Create account</h1>
      <p className="mt-1 text-sm text-slate-400">
        Register to save clues, solve mission puzzles, and unlock new cases.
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

      {confirmationMessage && (
        <div
          role="status"
          className="mt-4 space-y-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-100"
        >
          <div className="flex items-start gap-2">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            <span>{confirmationMessage}</span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1 font-semibold text-emerald-300 underline hover:text-emerald-200"
          >
            Go to Sign In
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="block text-xs font-medium text-slate-300"
          >
            Display Name <span className="text-slate-500">(optional)</span>
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            maxLength={60}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Investigator Name"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block text-xs font-medium text-slate-300"
          >
            Email
          </label>
          <input
            id="register-email"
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
            htmlFor="register-password"
            className="block text-xs font-medium text-slate-300"
          >
            Password <span className="text-slate-500">(min 8 characters)</span>
          </label>
          <input
            id="register-password"
            type="password"
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Choose a strong password"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:border-violet-500 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:opacity-60"
        >
          {loading ? "Creating account..." : "Create Account"}
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <p className="mt-5 border-t border-slate-800 pt-5 text-center text-xs text-slate-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-medium text-violet-300 hover:text-violet-200"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
