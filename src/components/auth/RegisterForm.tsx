"use client";

import { useState, useSyncExternalStore, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  Sparkles,
  UserPlus,
} from "lucide-react";
import {
  clearLocalGuestPreviewCookie,
  GuestEntryButton,
} from "@/components/auth/GuestEntryButton";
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

const ACCOUNT_PERKS = [
  {
    icon: ShieldCheck,
    title: "Save evidence across sessions",
    desc: "Keep every discovered clue synced safely to your investigator locker.",
  },
  {
    icon: Sparkles,
    title: "Unlock Missions 02 & 03",
    desc: "Progress sequentially from impersonation detection to privacy and boundary defense.",
  },
  {
    icon: Award,
    title: "Track verified scores & badges",
    desc: "Earn milestone badges as you verify cases and solve scenario puzzles.",
  },
] as const;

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
      return `Confirmation pending for ${parsed.email}. Check your email inbox and click the confirmation link before signing in.`;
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
  const hasMix = /[A-Za-z]/.test(password) && /\d/.test(password);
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
        router.push(sanitizeRedirectPath(nextPath, "/dashboard"));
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
        `Account created for ${confirmedEmail}! Check your email inbox and click the confirmation link before signing in.`
      );
      setLoading(false);
    } catch {
      setError("Network error while registering. Please try again.");
      setLoading(false);
    }
  }

  return (
    <div className="grid w-full max-w-4xl gap-6 lg:grid-cols-12 lg:items-start">
      {/* Left Registration Form Card */}
      <div className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
        <div className="inline-flex items-center gap-2 rounded-full bg-[#F3CCDE]/70 px-3 py-1 text-xs font-semibold text-[#5B3765]">
          <UserPlus className="h-3.5 w-3.5 text-[#9E6899]" />
          Not Okay Registration
        </div>

        <h1 className="mt-3 text-2xl font-bold tracking-tight text-[#5B3765]">
          Create your free investigator account
        </h1>
        <p className="mt-1 text-sm text-[#817382]">
          Save your investigation progress and unlock Missions 02 and 03.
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

        {activeConfirmationMessage && (
          <div
            role="status"
            className="mt-4 space-y-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900"
          >
            <div className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
              <span>{activeConfirmationMessage}</span>
            </div>
            <Link
              href="/login"
              className="inline-flex items-center gap-1 font-semibold text-[#5B3765] underline hover:text-[#9E6899]"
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
              className="block text-xs font-semibold text-[#38263D]"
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
              placeholder="How should we greet you?"
              className="mt-1.5 w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-3.5 py-2.5 text-sm text-[#38263D] placeholder:text-[#817382]/70 focus:border-[#9E6899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F3CCDE] disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="register-email"
              className="block text-xs font-semibold text-[#38263D]"
            >
              Email Address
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
              placeholder="you@domain.com"
              className="mt-1.5 w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-3.5 py-2.5 text-sm text-[#38263D] placeholder:text-[#817382]/70 focus:border-[#9E6899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F3CCDE] disabled:opacity-60"
            />
          </div>

          <div>
            <label
              htmlFor="register-password"
              className="block text-xs font-semibold text-[#38263D]"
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
                placeholder="Create a strong password"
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

            <div className="mt-2.5 grid gap-1.5 text-xs sm:grid-cols-2">
              <p
                className={`flex items-center gap-1.5 ${
                  password.length === 0
                    ? "text-[#817382]"
                    : hasMinLength
                      ? "text-emerald-700"
                      : "text-rose-700"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                At least 8 characters
              </p>
              <p
                className={`flex items-center gap-1.5 ${
                  hasMix ? "text-emerald-700" : "text-[#817382]"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                Recommended: letters &amp; numbers
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="register-confirm-password"
              className="block text-xs font-semibold text-[#38263D]"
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
              placeholder="Re-enter your password"
              className="mt-1.5 w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-3.5 py-2.5 text-sm text-[#38263D] placeholder:text-[#817382]/70 focus:border-[#9E6899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F3CCDE] disabled:opacity-60"
            />
            {confirmPassword.length > 0 && (
              <p
                className={`mt-1.5 flex items-center gap-1.5 text-xs ${
                  passwordsMatch ? "text-emerald-700" : "text-rose-700"
                }`}
              >
                <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                {passwordsMatch
                  ? "Passwords match"
                  : "Passwords do not match yet"}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#5B3765] px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#9E6899] disabled:opacity-60"
          >
            {loading ? "Creating account..." : "Create Account"}
            <ArrowRight className="h-4 w-4" />
          </button>
        </form>

        <div className="mt-5 space-y-3 border-t border-[#EADCE7] pt-5">
          <GuestEntryButton
            label="Preview Mission 01 as Guest instead"
            className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#EADCE7] bg-[#F7EDF3] px-4 py-2.5 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F3CCDE]/60 disabled:opacity-60"
          />
          <p className="text-center text-xs text-[#817382]">
            Already registered?{" "}
            <Link
              href="/login"
              className="font-semibold text-[#5B3765] hover:text-[#9E6899]"
            >
              Sign in instead
            </Link>
          </p>
        </div>
      </div>

      {/* Right Onboarding Guide */}
      <aside className="space-y-4 rounded-3xl border border-[#EADCE7] bg-[#F7EDF3] p-6 sm:p-7 lg:col-span-5">
        <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
          Included With Your Account
        </p>
        <ul className="space-y-4">
          {ACCOUNT_PERKS.map((perk) => {
            const Icon = perk.icon;
            return (
              <li
                key={perk.title}
                className="flex items-start gap-3 rounded-2xl border border-[#EADCE7] bg-white p-4"
              >
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#F3CCDE] text-[#5B3765]">
                  <Icon className="h-4.5 w-4.5" />
                </span>
                <div>
                  <h2 className="text-xs font-bold text-[#38263D]">
                    {perk.title}
                  </h2>
                  <p className="mt-1 text-xs leading-relaxed text-[#817382]">
                    {perk.desc}
                  </p>
                </div>
              </li>
            );
          })}
        </ul>

        <div className="rounded-2xl border border-[#D6A8C4] bg-white/80 p-4 text-xs text-[#38263D]">
          <p className="font-semibold text-[#5B3765]">
            About Email Confirmation
          </p>
          <p className="mt-1 leading-relaxed text-[#817382]">
            When email verification is enabled, you will receive a confirmation
            link before signing in for the first time.
          </p>
        </div>
      </aside>
    </div>
  );
}
