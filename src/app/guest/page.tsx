import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Compass,
  Info,
  Lock,
  Radar,
  Shield,
  UserPlus,
} from "lucide-react";
import { ExitGuestButton } from "@/components/auth/ExitGuestButton";
import { GuestEntryButton } from "@/components/auth/GuestEntryButton";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { GuestModeBadge } from "@/components/ui/StatusBadge";
import { getMissionById } from "@/features/echo/services/scenario.service";
import { getAuthContext, GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import { cookies } from "next/headers";

export const metadata: Metadata = {
  title: "Guest Explorer",
  description:
    "Preview Mission 01 locally in Guest Mode and learn how Not Okay works before creating an account.",
};

function GuestLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#5B3765] border-t-transparent" />
        <p className="text-sm font-medium text-[#817382]">
          Preparing guest workspace...
        </p>
      </div>
    </main>
  );
}

async function GuestWorkspaceContent() {
  let hasAnonSession = false;
  let isRegisteredUser = false;
  let displayName = "Guest Explorer";

  try {
    const ctx = await getAuthContext();
    if (ctx.isAuthenticated) {
      if (ctx.player.isGuest) {
        hasAnonSession = true;
      } else {
        isRegisteredUser = true;
        displayName = ctx.player.displayName || ctx.player.email || "Investigator";
      }
    }
  } catch {
    // Fall back safely to local browser preview workspace
  }

  const cookieStore = await cookies();
  const hasPreviewCookie =
    cookieStore.get("not_okay_guest_preview")?.value === "1";

  const mission01 = getMissionById("mission-01");
  const mission02 = getMissionById("mission-02");
  const mission03 = getMissionById("mission-03");

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-8">
        {isRegisteredUser && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#D6A8C4] bg-[#F7EDF3] px-5 py-3.5 text-xs text-[#5B3765]">
            <span>
              You are currently signed in as <strong>{displayName}</strong>. Use
              your investigator dashboard to track saved progress across all
              missions.
            </span>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 font-semibold underline hover:text-[#9E6899]"
            >
              Go to Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Header */}
        <header className="rounded-3xl bg-gradient-to-br from-[#5B3765] to-[#744880] p-6 text-white shadow-md sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <GuestModeBadge />
                <span className="rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold text-[#F3CCDE]">
                  {hasAnonSession
                    ? "Temporary Supabase Anonymous Session"
                    : hasPreviewCookie
                      ? "Active Local Preview Mode"
                      : "Local Browser Preview"}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Guest Explorer Workspace
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#F3CCDE]/95">
                Explore <strong>Mission 01 — {mission01?.title}</strong> safely
                without signing up. Test how the simulated social feed works and
                practice spotting warning signs at your own pace.
              </p>
            </div>

            {!isRegisteredUser && (
              <div className="flex flex-wrap items-center gap-2.5">
                {(hasAnonSession || hasPreviewCookie) ? (
                  <ExitGuestButton
                    hasSupabaseAnonSession={hasAnonSession}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
                  />
                ) : (
                  <GuestEntryButton
                    label="Activate Guest Mode"
                    className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]"
                  />
                )}
              </div>
            )}
          </div>
        </header>

        {/* Honest Guest Policy & Configuration Transparency */}
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#5B3765]">
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
              Included in Guest Mode
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[#38263D]">
              <li className="flex items-start gap-2.5">
                <Radar className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6899]" />
                <span>
                  Full access to{" "}
                  <strong>
                    Mission 01: {mission01?.title ?? "The Hidden Identity"}
                  </strong>{" "}
                  briefing and interactive social simulation.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6899]" />
                <span>
                  Collect clues locally in your browser&apos;s temporary
                  evidence locker while exploring the simulation.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6899]" />
                <span>
                  Full access to public Learning Resources on gender-based
                  digital harms and online safety habits.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-3xl border border-[#EADCE7] bg-[#FBF7FA] p-6">
            <h2 className="flex items-center gap-2 text-sm font-bold uppercase tracking-wider text-[#9E6899]">
              <Lock className="h-4 w-4" />
              Guest Mode Limitations
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[#817382]">
              <li className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6899]" />
                <span>
                  <strong>No server persistence:</strong> clues gathered in guest
                  preview stay only in this browser and are not saved to a
                  database profile.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6899]" />
                <span>
                  <strong>Verification puzzles &amp; scoring:</strong> locked
                  for registered accounts only.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#9E6899]" />
                <span>
                  <strong>
                    {mission02?.title} &amp; {mission03?.title}:
                  </strong>{" "}
                  unlock sequentially after completing Mission 01 with a
                  registered account.
                </span>
              </li>
            </ul>

            {!hasAnonSession && (
              <p className="mt-4 rounded-2xl border border-[#EADCE7] bg-white p-3 text-xs leading-relaxed text-[#817382]">
                {GUEST_ACCESS_POLICY.canUseLocalTemporaryProgress
                  ? "Note: Anonymous cloud authentication is currently disabled by project settings, so your guest preview runs safely in local-only mode."
                  : "Local-only preview active."}
              </p>
            )}
          </div>
        </section>

        {/* Action Cards */}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="flex flex-col justify-between rounded-3xl border border-[#D6A8C4] bg-white p-6 shadow-xs sm:p-7">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                Permitted Guest Mission
              </span>
              <h2 className="mt-2 text-xl font-bold text-[#5B3765]">
                Mission 01 — {mission01?.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#817382]">
                {mission01?.description}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/play/mission-01/simulation"
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9E6899]"
              >
                Launch Mission 01 Simulation
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/play/mission-01"
                className="inline-flex items-center gap-2 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2.5 text-sm font-semibold text-[#5B3765] hover:bg-[#F7EDF3]"
              >
                Read Briefing
              </Link>
            </div>
          </div>

          <div className="flex flex-col justify-between rounded-3xl border border-[#EADCE7] bg-[#F7EDF3] p-6 sm:p-7">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                Ready for the Full Track?
              </span>
              <h2 className="mt-2 text-xl font-bold text-[#5B3765]">
                Save progress &amp; unlock all three cases
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#38263D]/85">
                Creating a free account lets you submit evidence verification
                puzzles, earn badges, and continue into{" "}
                <strong>{mission02?.title}</strong> and{" "}
                <strong>{mission03?.title}</strong>.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9E6899]"
              >
                <UserPlus className="h-4 w-4" />
                Create Free Account
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-white px-4 py-2.5 text-sm font-semibold text-[#5B3765] hover:bg-[#F3CCDE]/40"
              >
                Sign In
              </Link>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}

export default function GuestWorkspacePage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <Suspense fallback={<GuestLoadingFallback />}>
        <GuestWorkspaceContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
