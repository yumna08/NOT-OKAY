"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
} from "lucide-react";
import { clearLocalGuestPreviewCookie } from "@/components/auth/GuestEntryButton";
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

const PENDING_CONFIRM_KEY = "not_okay_pending_confirmation";

function subscribePendingConfirmation(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", listener);
  window.addEventListener("notokay:pending-confirm", listener);
  return () => {
    window.removeEventListener("storage", listener);
    window.removeEventListener("notokay:pending-confirm", listener);
  };
}

function readPendingConfirmationClient(): string | null {
  if (typeof window === "undefined") return null;
  try {
    const saved = window.sessionStorage.getItem(PENDING_CONFIRM_KEY);
    if (!saved) return null;
    const parsed = JSON.parse(saved) as { email?: string; ts?: number };
    if (
      parsed.email &&
      typeof parsed.ts === "number" &&
      Date.now() - parsed.ts < 15 * 60 * 1000
    ) {
      return `Confirmation pending for ${parsed.email}. Check your inbox before signing in.`;
    }
    window.sessionStorage.removeItem(PENDING_CONFIRM_KEY);
  } catch {
    return null;
  }
  return null;
}

export function RegisterForm({ nextPath }: { nextPath?: string | null }) {
  const router = useRouter();
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState<string | null>(
    null
  );
  const storedPendingConfirmation = useSyncExternalStore(
    subscribePendingConfirmation,
    readPendingConfirmationClient,
    () => null
  );
  const activeConfirmationMessage =
    confirmationMessage ?? (!error ? storedPendingConfirmation : null);

  const hasMinLength = password.length >= 8;
  const passwordsMatch =
    confirmPassword.length > 0 && confirmPassword === password;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (loading) return;

    setLoading(true);
    setError(null);
    setConfirmationMessage(null);

    const trimmedEmail = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setError("Please enter a valid email address.");
      setLoading(false);
      return;
    }

    if (password.length < 8) {
      setError("Password must be at least 8 characters long.");
      setLoading(false);
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match. Re-enter the same password.");
      setLoading(false);
      return;
    }

    try {
      const payload: {
        email: string;
        password: string;
        confirmPassword: string;
        displayName?: string;
      } = {
        email: trimmedEmail,
        password,
        confirmPassword,
      };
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
        clearLocalGuestPreviewCookie();
        if (typeof window !== "undefined") {
          window.sessionStorage.removeItem(PENDING_CONFIRM_KEY);
        }
        router.push(sanitizeRedirectPath(nextPath, "/cases"));
        router.refresh();
        return;
      }

      const confirmedEmail = json.data.user?.email ?? trimmedEmail;
      if (typeof window !== "undefined") {
        window.sessionStorage.setItem(
          PENDING_CONFIRM_KEY,
          JSON.stringify({ email: confirmedEmail, ts: Date.now() })
        );
        window.dispatchEvent(new Event("notokay:pending-confirm"));
      }
      setPassword("");
      setConfirmPassword("");
      setConfirmationMessage(
        `Account created for ${confirmedEmail}! Check your inbox to confirm before signing in.`
      );
      setLoading(false);
    } catch {
      setError("Network error while registering. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 shadow-[0_0_50px_rgba(91,55,101,0.22)] sm:p-8">
      <h1 className="text-2xl font-bold tracking-tight text-[#FBF7FA]">
        Create Account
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

      {activeConfirmationMessage && (
        <div
          role="status"
          className="mt-4 space-y-2 rounded-xl border border-emerald-400/45 bg-emerald-950/55 p-4 text-xs text-emerald-200"
        >
          <div className="flex items-start gap-2">
            <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
            <span>{activeConfirmationMessage}</span>
          </div>
          <Link
            href="/login"
            className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE] underline hover:text-white"
          >
            Go to Sign In
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <form onSubmit={handleSubmit} noValidate className="mt-6 space-y-4">
        <div>
          <label
            htmlFor="register-name"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6A8C4]"
          >
            Display Name{" "}
            <span className="font-normal text-[#817382]">(optional)</span>
          </label>
          <input
            id="register-name"
            type="text"
            autoComplete="name"
            maxLength={60}
            disabled={loading}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="Your name"
            className="mt-1.5 w-full rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2.5 text-sm text-[#FBF7FA] placeholder:text-[#817382] focus:border-[#D6A8C4] focus:outline-none focus:ring-2 focus:ring-[#9E6899]/40 disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="register-email"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6A8C4]"
          >
            Email
          </label>
          <input
            id="register-email"
            type="email"
            autoComplete="email"
            required
            disabled={loading}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              if (error) setError(null);
            }}
            placeholder="you@example.com"
            className="mt-1.5 w-full rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2.5 text-sm text-[#FBF7FA] placeholder:text-[#817382] focus:border-[#D6A8C4] focus:outline-none focus:ring-2 focus:ring-[#9E6899]/40 disabled:opacity-60"
          />
        </div>

        <div>
          <label
            htmlFor="register-password"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6A8C4]"
          >
            Password
          </label>
          <div className="relative mt-1.5">
            <input
              id="register-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              required
              minLength={8}
              maxLength={128}
              disabled={loading}
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Minimum 8 characters"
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
          {password.length > 0 && !hasMinLength && (
            <p className="mt-1.5 text-xs text-rose-300">
              At least 8 characters required
            </p>
          )}
        </div>

        <div>
          <label
            htmlFor="register-confirm-password"
            className="block font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#D6A8C4]"
          >
            Confirm Password
          </label>
          <input
            id="register-confirm-password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={128}
            disabled={loading}
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Re-enter password"
            className="mt-1.5 w-full rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2.5 text-sm text-[#FBF7FA] placeholder:text-[#817382] focus:border-[#D6A8C4] focus:outline-none focus:ring-2 focus:ring-[#9E6899]/40 disabled:opacity-60"
          />
          {confirmPassword.length > 0 && (
            <p
              className={`mt-1.5 flex items-center gap-1.5 text-xs ${
                passwordsMatch ? "text-emerald-300" : "text-rose-300"
              }`}
            >
              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
              {passwordsMatch ? "Passwords match" : "Passwords do not match"}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={loading}
          className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#FBF7FA] shadow-[0_0_20px_rgba(158,104,153,0.28)] transition-opacity hover:opacity-95 disabled:opacity-60"
        >
          {loading ? "Creating Account..." : "Create Account"}
          <ArrowRight className="h-3.5 w-3.5" />
        </button>
      </form>

      <p className="mt-5 border-t border-[#63476A]/55 pt-4 text-center text-xs text-[#B7A6B8]">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-[#F3CCDE] underline decoration-[#9E6899] underline-offset-4 hover:text-white"
        >
          Sign in
        </Link>
      </p>
    </div>
  );
}
