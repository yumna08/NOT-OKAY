import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  CheckCircle2,
  Eye,
  Lock,
  Shield,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { UnlockMissionButton } from "@/components/dashboard/UnlockMissionButton";
import { getAuthContext, GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import {
  listMissionsForPlayer,
  type MissionOverviewItem,
} from "@/services/mission.service";
import {
  getPlayerProgressOverview,
  type PlayerProgressOverview,
} from "@/services/progress.service";

function DashboardLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-300">
      <div className="space-y-2 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
        <p className="text-sm font-medium">Loading player dashboard...</p>
      </div>
    </div>
  );
}

async function DashboardContent() {
  let ctx: Awaited<ReturnType<typeof getAuthContext>> | null = null;
  let loadError: string | null = null;

  try {
    ctx = await getAuthContext();
  } catch (err) {
    loadError =
      err instanceof Error
        ? err.message
        : "Unable to verify player profile with Supabase.";
  }

  if (ctx && !ctx.isAuthenticated) {
    redirect("/login?next=/dashboard");
  }

  if (loadError || !ctx || !ctx.isAuthenticated) {
    return (
      <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
        <div className="mx-auto max-w-2xl rounded-2xl border border-rose-500/40 bg-slate-900 p-6 shadow-xl">
          <div className="flex items-start gap-3 text-rose-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-semibold text-white">
                Dashboard Unavailable
              </h1>
              <p className="mt-1 text-sm text-rose-200">
                {loadError ??
                  "Your session or database profile could not be loaded."}
              </p>
              <p className="mt-2 text-xs text-slate-400">
                Ensure Phase 5 and Phase 1 database migrations are applied to
                the connected Supabase database.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
            >
              Return to Sign In
            </Link>
            <LogoutButton />
          </div>
        </div>
      </main>
    );
  }

  const { player, supabase } = ctx;

  if (player.isGuest) {
    return (
      <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
        <div className="mx-auto max-w-3xl space-y-6">
          <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-medium text-amber-200">
                <Eye className="h-3.5 w-3.5" />
                Guest Session (Restricted)
              </span>
              <h1 className="mt-2 text-xl font-semibold text-white">
                Guest Explorer Mode
              </h1>
              <p className="mt-1 text-xs text-slate-400">
                Mission 01 is accessible locally. Persistent progress, puzzles,
                additional missions, and admin access require a registered
                account.
              </p>
            </div>
            <LogoutButton />
          </header>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
            <h2 className="text-sm font-semibold text-white">
              Active Guest Restrictions
            </h2>
            <ul className="space-y-1.5 text-xs text-slate-300">
              <li>
                Allowed missions: {GUEST_ACCESS_POLICY.allowedMissionIds.join(", ")}
              </li>
              <li>
                Persistent database progress:{" "}
                {GUEST_ACCESS_POLICY.canPersistProgress ? "Allowed" : "Blocked"}
              </li>
              <li>
                Puzzle submissions & mission unlocks:{" "}
                {GUEST_ACCESS_POLICY.canSubmitPuzzles ? "Allowed" : "Blocked"}
              </li>
            </ul>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href="/play/mission-01/simulation"
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
              >
                Open Mission 01 Simulation
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                Register Full Account
              </Link>
            </div>
          </section>
        </div>
      </main>
    );
  }

  let missions: MissionOverviewItem[] = [];
  let overview: PlayerProgressOverview | null = null;
  let dataError: string | null = null;

  try {
    const [loadedMissions, loadedOverview] = await Promise.all([
      listMissionsForPlayer(supabase, player.id),
      getPlayerProgressOverview(supabase, player.id),
    ]);
    missions = loadedMissions;
    overview = loadedOverview;
  } catch (err) {
    dataError =
      err instanceof Error
        ? err.message
        : "Failed to load Supabase mission progress.";
  }

  return (
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-5xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-violet-500/30 bg-violet-500/15 px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-violet-200">
                <Shield className="h-3.5 w-3.5" />
                {player.role}
              </span>
              <span className="text-xs text-slate-400">{player.email}</span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold text-white">
              {player.displayName || "Investigator Dashboard"}
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Total Verified Score:{" "}
              <span className="font-semibold text-violet-300">
                {overview?.totalScore ?? player.totalScore} pts
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {player.role === "admin" && (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl border border-violet-500/40 bg-violet-500/15 px-3.5 py-2 text-xs font-semibold text-violet-200 hover:bg-violet-500/25"
              >
                Admin Console
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            )}
            <LogoutButton />
          </div>
        </header>

        {dataError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-5 text-sm text-rose-200"
          >
            <p className="font-semibold text-white">
              Unable to load mission progress from Supabase
            </p>
            <p className="mt-1 text-xs">{dataError}</p>
          </div>
        ) : (
          <>
            <section className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">Total Score</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {overview?.totalScore ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">Clues Discovered</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {overview?.stats.discoveredCluesCount ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">Puzzles Solved</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {overview?.stats.solvedPuzzlesCount ?? 0}
                </p>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-4">
                <p className="text-xs text-slate-400">Missions Completed</p>
                <p className="mt-1 text-2xl font-semibold text-white">
                  {overview?.stats.completedMissionsCount ?? 0} /{" "}
                  {missions.length}
                </p>
              </div>
            </section>

            {overview &&
              overview.stats.discoveredCluesCount === 0 &&
              overview.stats.completedMissionsCount === 0 && (
                <div className="rounded-2xl border border-slate-800 bg-slate-900/50 px-5 py-4 text-xs text-slate-300">
                  No clues collected yet. Start{" "}
                  <span className="font-semibold text-white">Mission 01</span>{" "}
                  below to begin your EchoSpace investigation.
                </div>
              )}

            <section className="space-y-3">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-400">
                Available Cases
              </h2>
              <div className="grid gap-4 md:grid-cols-3">
                {missions.map((mission) => {
                  const progressMission = overview?.missions.find(
                    (m) => m.missionId === mission.id
                  );
                  const discovered =
                    progressMission?.investigation.discoveredCount ?? 0;
                  const isCompleted = mission.status === "completed";

                  return (
                    <div
                      key={mission.id}
                      className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/80 p-5"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] font-semibold uppercase text-slate-300">
                            {mission.id}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                              !mission.accessible
                                ? "bg-slate-800 text-slate-400"
                                : isCompleted
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-violet-500/15 text-violet-200"
                            }`}
                          >
                            {!mission.accessible ? (
                              <Lock className="h-3 w-3" />
                            ) : isCompleted ? (
                              <CheckCircle2 className="h-3 w-3" />
                            ) : null}
                            {mission.status}
                          </span>
                        </div>

                        <h3 className="mt-3 text-base font-semibold text-white">
                          {mission.title}
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                          {mission.description}
                        </p>
                      </div>

                      <div className="mt-5 space-y-3 border-t border-slate-800 pt-4">
                        <div className="flex items-center justify-between text-xs text-slate-300">
                          <span>
                            Clues: {discovered} / {mission.totalClues}
                          </span>
                          <span>Score: {mission.score} pts</span>
                        </div>

                        {mission.accessible ? (
                          <div className="flex flex-wrap items-center gap-2">
                            <Link
                              href={`/play/${mission.id}/simulation`}
                              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500"
                            >
                              {isCompleted
                                ? "Review Investigation"
                                : "Open Simulation"}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-[11px] text-slate-400">
                              {mission.unlockRequirement ??
                                "Complete previous mission to unlock."}
                            </p>
                            <UnlockMissionButton missionId={mission.id} />
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {overview && overview.achievements.length > 0 && (
              <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Award className="h-4 w-4 text-amber-300" />
                  Achievements ({overview.achievements.length})
                </h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {overview.achievements.map((a) => (
                    <span
                      key={a.code}
                      className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-200"
                    >
                      {a.code}
                    </span>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<DashboardLoadingFallback />}>
      <DashboardContent />
    </Suspense>
  );
}
