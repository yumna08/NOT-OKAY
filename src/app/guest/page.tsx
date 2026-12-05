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
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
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
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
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
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#BA88AE]/55 bg-[#211629]/95 px-5 py-3.5 text-xs text-[#F3CCDE]">
            <span>
              Signed in as <strong>{displayName}</strong>. Open your
              investigator dashboard to track saved progress across all
              missions.
            </span>
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] underline decoration-[#BA88AE] underline-offset-4 hover:text-[#F3CCDE]"
            >
              Go to Dashboard
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}

        {/* Header */}
        <header className="relative rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 text-[#FBF7FA] shadow-[0_0_40px_rgba(91,55,101,0.2)] sm:p-8">
          <CornerBrackets />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <GuestModeBadge />
                <span className="rounded border border-[#63476A] bg-[#160F1D] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.12em] text-[#B7A6B8]">
                  {hasAnonSession
                    ? "Temporary Anonymous Session"
                    : hasPreviewCookie
                      ? "Active Local Preview Mode"
                      : "Local Browser Preview"}
                </span>
              </div>
              <h1 className="text-2xl font-bold tracking-tight text-[#FBF7FA] sm:text-3xl">
                Guest Explorer Workspace
              </h1>
              <p className="max-w-2xl text-sm leading-relaxed text-[#B7A6B8]">
                Explore{" "}
                <strong className="text-[#F3CCDE]">
                  Mission 01 — {mission01?.title}
                </strong>{" "}
                safely without signing up. Test how the simulated social feed
                works and practice spotting warning signs at your own pace.
              </p>
            </div>

            {!isRegisteredUser && (
              <div className="flex flex-wrap items-center gap-2.5">
                {hasAnonSession || hasPreviewCookie ? (
                  <ExitGuestButton
                    hasSupabaseAnonSession={hasAnonSession}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35]"
                  />
                ) : (
                  <GuestEntryButton
                    label="Activate Guest Mode"
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
                  />
                )}
              </div>
            )}
          </div>
        </header>

        {/* Honest Guest Policy & Configuration Transparency */}
        <section className="grid gap-6 md:grid-cols-2">
          <div className="rounded-2xl border border-[#63476A]/70 bg-[#211629]/90 p-6">
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#F3CCDE]">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" />
              Included in Guest Mode
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[#B7A6B8]">
              <li className="flex items-start gap-2.5">
                <Radar className="mt-0.5 h-4 w-4 shrink-0 text-[#D6A8C4]" />
                <span>
                  Full access to{" "}
                  <strong className="text-[#FBF7FA]">
                    Mission 01: {mission01?.title ?? "The Hidden Identity"}
                  </strong>{" "}
                  briefing and interactive social simulation.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Compass className="mt-0.5 h-4 w-4 shrink-0 text-[#D6A8C4]" />
                <span>
                  Collect clues locally in your browser&apos;s temporary
                  evidence locker while exploring the simulation.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Shield className="mt-0.5 h-4 w-4 shrink-0 text-[#D6A8C4]" />
                <span>
                  Full access to public Learning Resources on gender-based
                  digital harms and online safety habits.
                </span>
              </li>
            </ul>
          </div>

          <div className="rounded-2xl border border-[#63476A]/70 bg-[#1B1224]/90 p-6">
            <h2 className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
              <Lock className="h-4 w-4" />
              Guest Mode Limitations
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[#B7A6B8]">
              <li className="flex items-start gap-2.5">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#BA88AE]" />
                <span>
                  <strong className="text-[#FBF7FA]">No server persistence:</strong>{" "}
                  clues gathered in guest preview stay only in this browser and
                  are not saved to a database profile.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#BA88AE]" />
                <span>
                  <strong className="text-[#FBF7FA]">
                    Verification puzzles &amp; scoring:
                  </strong>{" "}
                  locked for registered accounts only.
                </span>
              </li>
              <li className="flex items-start gap-2.5">
                <Lock className="mt-0.5 h-4 w-4 shrink-0 text-[#BA88AE]" />
                <span>
                  <strong className="text-[#FBF7FA]">
                    {mission02?.title} &amp; {mission03?.title}:
                  </strong>{" "}
                  unlock sequentially after completing Mission 01 with a
                  registered account.
                </span>
              </li>
            </ul>

            {!hasAnonSession && (
              <p className="mt-4 rounded-xl border border-[#63476A]/55 bg-[#160F1D] p-3 text-xs leading-relaxed text-[#B7A6B8]">
                {GUEST_ACCESS_POLICY.canUseLocalTemporaryProgress
                  ? "Note: Anonymous cloud authentication is disabled by project settings, so your guest preview runs safely in local-only mode."
                  : "Local-only preview active."}
              </p>
            )}
          </div>
        </section>

        {/* Action Cards */}
        <section className="grid gap-5 md:grid-cols-2">
          <div className="relative flex flex-col justify-between rounded-2xl border border-[#9E6899]/60 bg-[#211629]/95 p-6 sm:p-7">
            <CornerBrackets size="h-3 w-3" />
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#BA88AE]">
                Permitted Guest Mission
              </span>
              <h2 className="mt-2 text-xl font-bold text-[#FBF7FA]">
                Mission 01 — {mission01?.title}
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B7A6B8]">
                {mission01?.description}
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/play/mission-01/simulation"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] transition-opacity hover:opacity-95"
              >
                Launch Simulation
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/play/mission-01"
                className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
              >
                Read Briefing
              </Link>
            </div>
          </div>

          <div className="relative flex flex-col justify-between rounded-2xl border border-[#63476A]/70 bg-[#211629]/85 p-6 sm:p-7">
            <div>
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#BA88AE]">
                Full Curriculum Access
              </span>
              <h2 className="mt-2 text-xl font-bold text-[#FBF7FA]">
                Save progress &amp; unlock all three cases
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B7A6B8]">
                Creating a free account lets you submit evidence verification
                puzzles, earn badges, and continue into{" "}
                <strong className="text-[#F3CCDE]">{mission02?.title}</strong>{" "}
                and{" "}
                <strong className="text-[#F3CCDE]">{mission03?.title}</strong>.
              </p>
            </div>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-[#2D1D35] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#D6A8C4] hover:bg-[#5B3765]"
              >
                <UserPlus className="h-4 w-4" />
                Sign Up Free
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#B7A6B8] hover:border-[#BA88AE] hover:text-[#FBF7FA]"
              >
                Login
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
    <CyberPageShell>
      <SiteHeader />
      <Suspense fallback={<GuestLoadingFallback />}>
        <GuestWorkspaceContent />
      </Suspense>
      <SiteFooter />
    </CyberPageShell>
  );
}
