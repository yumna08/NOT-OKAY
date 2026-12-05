import Link from "next/link";
import { ArrowRight, Eye, Lock, Shield, UserPlus } from "lucide-react";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <div className="w-full max-w-2xl rounded-3xl border border-slate-800 bg-slate-900/90 p-8 shadow-2xl sm:p-10">
        <div className="inline-flex items-center gap-2 rounded-full border border-violet-500/30 bg-violet-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-violet-300">
          <Shield className="h-3.5 w-3.5" />
          ECHO: CTRL+HER
        </div>

        <h1 className="mt-5 text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Investigate digital safety cases inside EchoSpace
        </h1>

        <p className="mt-3 text-sm leading-relaxed text-slate-300 sm:text-base">
          Sign in with your investigator account to save clues, solve case
          puzzles, and unlock progressive missions—or try Mission 01 locally in
          guest mode.
        </p>

        <div className="mt-8 grid gap-3 sm:grid-cols-2">
          <Link
            href="/login"
            className="inline-flex items-center justify-between rounded-2xl bg-violet-600 px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500"
          >
            <span>Sign In</span>
            <ArrowRight className="h-4 w-4" />
          </Link>

          <Link
            href="/register"
            className="inline-flex items-center justify-between rounded-2xl border border-slate-700 bg-slate-950 px-5 py-3.5 text-sm font-semibold text-slate-100 transition-colors hover:border-slate-600 hover:bg-slate-800"
          >
            <span className="inline-flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-violet-300" />
              Create Account
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
          </Link>

          <Link
            href="/dashboard"
            className="inline-flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/70 px-5 py-3.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-900"
          >
            <span className="inline-flex items-center gap-2">
              <Lock className="h-4 w-4 text-slate-400" />
              Player Dashboard
            </span>
            <ArrowRight className="h-4 w-4 text-slate-500" />
          </Link>

          <Link
            href="/play/mission-01/simulation"
            className="inline-flex items-center justify-between rounded-2xl border border-slate-800 bg-slate-950/70 px-5 py-3.5 text-sm font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-900"
          >
            <span className="inline-flex items-center gap-2">
              <Eye className="h-4 w-4 text-amber-300" />
              Try Mission 01 (Guest)
            </span>
            <ArrowRight className="h-4 w-4 text-slate-500" />
          </Link>
        </div>
      </div>
    </main>
  );
}
