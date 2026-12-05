import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  Clock,
  Compass,
  Lock,
  Puzzle,
  Shield,
  Sparkles,
  User,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { UnlockMissionButton } from "@/components/dashboard/UnlockMissionButton";
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import {
  DifficultyBadge,
  GuestModeBadge,
  MissionStatusBadge,
} from "@/components/ui/StatusBadge";
import {
  ACHIEVEMENT_CATALOG,
  formatShortDate,
  MISSION_TRACK_META,
} from "@/lib/achievements-ui";
import { getAuthContext, GUEST_ACCESS_POLICY } from "@/lib/auth/session";
import {
  listMissionsForPlayer,
  type MissionOverviewItem,
} from "@/services/mission.service";
import {
  getPlayerProgressOverview,
  type PlayerProgressOverview,
} from "@/services/progress.service";

export const metadata: Metadata = {
  title: "Dashboard",
  description:
    "Track your Not Okay investigation progress, active cases, and earned safety badges.",
};

function DashboardLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
          Loading investigator dashboard...
        </p>
      </div>
    </main>
  );
}

async function DashboardContent() {
  let ctx: Awaited<ReturnType<typeof getAuthContext>> | null = null;
  let loadError: string | null = null;

  try {
    ctx = await getAuthContext();
  } catch {
    loadError = "Unable to verify player profile right now.";
  }

  if (ctx && !ctx.isAuthenticated) {
    redirect("/login?next=/dashboard");
  }

  if (loadError || !ctx || !ctx.isAuthenticated) {
    return (
      <main className="flex-1 px-4 py-12">
        <div className="relative mx-auto max-w-2xl rounded-2xl border border-rose-400/45 bg-[#211629]/95 p-6 sm:p-8">
          <CornerBrackets size="h-3 w-3" />
          <div className="flex items-start gap-3 text-rose-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#FBF7FA]">
                Dashboard Unavailable
              </h1>
              <p className="mt-1 text-sm text-rose-200">
                {loadError ??
                  "Your session or database profile could not be loaded."}
              </p>
              <p className="mt-2 text-xs text-[#B7A6B8]">
                Verify that database migrations are applied and your session is
                active.
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/login"
              className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
            >
              Return to Sign In
            </Link>
            <LogoutButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] text-[#F3CCDE]" />
          </div>
        </div>
      </main>
    );
  }

  const { player } = ctx;

  if (player.isGuest) {
    return (
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="relative flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 text-[#FBF7FA] sm:p-8">
            <CornerBrackets />
            <div className="space-y-2">
              <GuestModeBadge />
              <h1 className="text-2xl font-bold">Guest Explorer Workspace</h1>
              <p className="max-w-xl text-sm text-[#B7A6B8]">
                You can explore Mission 01 locally inside the Not Okay
                simulation. Create a registered account to persist clues, solve
                puzzles, and unlock Missions 02 and 03.
              </p>
            </div>
            <LogoutButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]" />
          </header>

          <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6 sm:p-8">
            <h2 className="font-mono text-xs font-bold uppercase tracking-[0.16em] text-[#BA88AE]">
              Active Guest Policy
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-[#B7A6B8]">
              <li>
                Accessible mission:{" "}
                <strong className="text-[#F3CCDE]">
                  {GUEST_ACCESS_POLICY.allowedMissionIds.join(", ")}
                </strong>
              </li>
              <li>
                Database persistence &amp; puzzle submissions:{" "}
                <strong className="text-[#FBF7FA]">
                  Disabled for guest accounts
                </strong>
              </li>
            </ul>

            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/play/mission-01"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
              >
                Explore Mission 01
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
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
      listMissionsForPlayer(player.id),
      getPlayerProgressOverview(player.id),
    ]);
    missions = loadedMissions;
    overview = loadedOverview;
  } catch {
    dataError = "Unable to load mission progress right now.";
  }

  const totalPossibleClues = missions.reduce((sum, m) => sum + m.totalClues, 0);
  const discoveredCluesTotal = overview?.stats.discoveredCluesCount ?? 0;
  const completedMissionsCount = overview?.stats.completedMissionsCount ?? 0;
  const solvedPuzzlesCount = overview?.stats.solvedPuzzlesCount ?? 0;
  const overallProgressPct =
    missions.length > 0
      ? Math.round((completedMissionsCount / missions.length) * 100)
      : 0;

  const activeMission =
    missions.find((m) => m.accessible && m.status === "in_progress") ??
    missions.find((m) => m.accessible && m.status === "unlocked") ??
    missions.find((m) => m.accessible) ??
    null;

  const activityItems: Array<{
    id: string;
    label: string;
    sublabel: string;
    timestamp: string;
  }> = [];

  if (overview) {
    for (const mOverview of overview.missions) {
      const missionMeta = missions.find((m) => m.id === mOverview.missionId);
      const missionTitle = missionMeta?.title ?? mOverview.missionId;

      if (mOverview.completedAt) {
        activityItems.push({
          id: `complete-${mOverview.missionId}`,
          label: `Completed ${missionTitle}`,
          sublabel: `Mission Score: ${mOverview.score} pts`,
          timestamp: mOverview.completedAt,
        });
      }

      for (const clue of mOverview.investigation.discoveredClues) {
        activityItems.push({
          id: `clue-${clue.clueId}`,
          label: `Collected clue: ${clue.title}`,
          sublabel: missionTitle,
          timestamp: clue.discoveredAt,
        });
      }
    }

    for (const ach of overview.achievements) {
      activityItems.push({
        id: `ach-${ach.code}`,
        label: `Earned badge: ${ACHIEVEMENT_CATALOG[ach.code]?.title ?? ach.code}`,
        sublabel: ach.missionId ?? "Curriculum Milestone",
        timestamp: ach.unlockedAt,
      });
    }
  }

  activityItems.sort(
    (a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp)
  );
  const recentActivity = activityItems.slice(0, 6);
  const unlockedAchievementCodes = new Set(
    overview?.achievements.map((a) => a.code) ?? []
  );

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Welcome Hero Strip */}
        <header className="relative rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 text-[#FBF7FA] shadow-[0_0_40px_rgba(91,55,101,0.22)] sm:p-8">
          <CornerBrackets />
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded border border-[#9E6899]/50 bg-[#160F1D] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3CCDE]">
                  <Shield className="h-3.5 w-3.5 text-[#D6A8C4]" />
                  {player.role === "admin"
                    ? "Administrator"
                    : "Not Okay Investigator"}
                </span>
                {player.email && (
                  <span className="font-mono text-xs text-[#B7A6B8]">
                    {player.email}
                  </span>
                )}
              </div>

              <h1 className="text-2xl font-bold tracking-tight text-[#FBF7FA] sm:text-3xl">
                Welcome back, {player.displayName || "Investigator"}
              </h1>
              <p className="max-w-2xl text-sm text-[#B7A6B8]">
                Monitor your Not Okay evidence discoveries, verification
                puzzles, and active digital safety cases.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Link
                href="/cases"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
              >
                <Compass className="h-3.5 w-3.5" />
                Missions
              </Link>
              <Link
                href="/profile"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
              >
                <User className="h-3.5 w-3.5" />
                Profile
              </Link>
              <Link
                href="/resources"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
              >
                <BookOpen className="h-3.5 w-3.5" />
                Resources
              </Link>
            </div>
          </div>

          {!dataError && (
            <div className="mt-6 border-t border-[#63476A]/55 pt-5">
              <div className="flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.14em]">
                <span className="text-[#D6A8C4]">
                  Curriculum Completion ({completedMissionsCount} of{" "}
                  {missions.length} missions)
                </span>
                <span className="font-bold text-[#F3CCDE]">
                  {overallProgressPct}%
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#160F1D]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#9E6899] to-[#F3CCDE] transition-all"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>
            </div>
          )}
        </header>

        {dataError ? (
          <div
            role="alert"
            className="rounded-2xl border border-rose-400/45 bg-[#211629]/95 p-6"
          >
            <div className="flex items-start gap-3 text-rose-300">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h2 className="text-base font-bold text-[#FBF7FA]">
                  Unable to load mission progress right now
                </h2>
                <p className="mt-1 text-xs text-rose-200">{dataError}</p>
              </div>
            </div>
          </div>
        ) : (
          <>
            {/* KPI Stats */}
            <section
              aria-label="Progress summary"
              className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
            >
              <div className="rounded-xl border border-[#63476A]/70 border-l-4 border-l-[#F3CCDE] bg-[#211629]/90 p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#BA88AE]">
                  Verified Total Score
                </p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#F3CCDE]">
                  {overview?.totalScore ?? player.totalScore} PTS
                </p>
              </div>
              <div className="rounded-xl border border-[#63476A]/70 border-l-4 border-l-[#D6A8C4] bg-[#211629]/90 p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#BA88AE]">
                  Clues Discovered
                </p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#FBF7FA]">
                  {discoveredCluesTotal}{" "}
                  <span className="text-sm font-normal text-[#817382]">
                    / {totalPossibleClues}
                  </span>
                </p>
              </div>
              <div className="rounded-xl border border-[#63476A]/70 border-l-4 border-l-[#BA88AE] bg-[#211629]/90 p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#BA88AE]">
                  Puzzles Verified
                </p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#FBF7FA]">
                  {solvedPuzzlesCount}
                </p>
              </div>
              <div className="rounded-xl border border-[#63476A]/70 border-l-4 border-l-[#9E6899] bg-[#211629]/90 p-5">
                <p className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#BA88AE]">
                  Badges Earned
                </p>
                <p className="mt-1.5 font-mono text-2xl font-bold text-[#FBF7FA]">
                  {overview?.stats.achievementsCount ?? 0}
                </p>
              </div>
            </section>

            {/* Continue Learning + Recent Activity */}
            <section className="grid gap-6 lg:grid-cols-12">
              <div className="relative rounded-2xl border border-[#9E6899]/60 bg-[#211629]/95 p-6 sm:p-7 lg:col-span-7">
                <CornerBrackets size="h-3 w-3" />
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
                  <Sparkles className="h-4 w-4 text-[#F3CCDE]" />
                  Active Case Spotlight
                </div>

                {activeMission ? (
                  <div className="mt-4 space-y-5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#D6A8C4]">
                        {MISSION_TRACK_META[activeMission.id]?.code ??
                          activeMission.id}
                      </span>
                      <MissionStatusBadge status={activeMission.status} />
                      <DifficultyBadge difficulty={activeMission.difficulty} />
                    </div>

                    <div>
                      <h2 className="text-2xl font-bold text-[#FBF7FA]">
                        {activeMission.title}
                      </h2>
                      <p className="mt-2 text-sm leading-relaxed text-[#B7A6B8]">
                        {activeMission.description}
                      </p>
                    </div>

                    {(() => {
                      const ov = overview?.missions.find(
                        (m) => m.missionId === activeMission.id
                      );
                      const cluePct =
                        ov?.investigation.completionPercentage ?? 0;
                      const clueCount = ov?.investigation.discoveredCount ?? 0;
                      return (
                        <div className="rounded-xl border border-[#63476A]/65 bg-[#160F1D]/85 p-4">
                          <div className="flex items-center justify-between font-mono text-[11px] text-[#D6A8C4]">
                            <span>
                              EVIDENCE COLLECTED: {clueCount} /{" "}
                              {activeMission.totalClues} CLUES
                            </span>
                            <span className="font-bold text-[#F3CCDE]">
                              {cluePct}%
                            </span>
                          </div>
                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[#2D1D35]">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#9E6899] to-[#F3CCDE]"
                              style={{ width: `${cluePct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex flex-wrap gap-3 pt-1">
                      <Link
                        href={`/play/${activeMission.id}/simulation`}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
                      >
                        Open Simulation
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                      <Link
                        href={`/play/${activeMission.id}/puzzles`}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
                      >
                        <Puzzle className="h-3.5 w-3.5" />
                        Puzzles
                      </Link>
                      <Link
                        href={`/play/${activeMission.id}`}
                        className="inline-flex items-center gap-1.5 px-2 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#B7A6B8] hover:text-[#F3CCDE]"
                      >
                        Briefing &rarr;
                      </Link>
                    </div>
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-[#B7A6B8]">
                    No unlocked missions found yet. Visit the{" "}
                    <Link
                      href="/cases"
                      className="font-semibold text-[#F3CCDE] underline"
                    >
                      Mission Library
                    </Link>{" "}
                    to initialize Mission 01.
                  </p>
                )}
              </div>

              {/* Recent Activity */}
              <div className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6 lg:col-span-5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
                    <Clock className="h-4 w-4 text-[#D6A8C4]" />
                    Recent Activity
                  </div>
                  <Link
                    href="/profile"
                    className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE] hover:text-white"
                  >
                    Full history &rarr;
                  </Link>
                </div>

                {recentActivity.length === 0 ? (
                  <div className="mt-5 rounded-xl border border-dashed border-[#63476A]/70 bg-[#160F1D]/70 p-6 text-center">
                    <p className="text-sm font-medium text-[#FBF7FA]">
                      No recorded activity yet
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
                      Collect clues inside the Not Okay simulation or solve a
                      puzzle to build your verified timeline.
                    </p>
                  </div>
                ) : (
                  <ol className="relative mt-5 space-y-4 border-l-2 border-[#63476A] pl-4">
                    {recentActivity.map((item) => (
                      <li key={item.id} className="relative">
                        <span
                          aria-hidden="true"
                          className="absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full border-2 border-[#211629] bg-[#D6A8C4]"
                        />
                        <div className="flex items-start justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <p className="font-semibold text-[#FBF7FA]">
                              {item.label}
                            </p>
                            <p className="mt-0.5 text-[#B7A6B8]">
                              {item.sublabel}
                            </p>
                          </div>
                          <span className="shrink-0 font-mono text-[10px] text-[#817382]">
                            {formatShortDate(item.timestamp)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ol>
                )}
              </div>
            </section>

            {/* Missions Quick Status Strip */}
            <section className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-mono text-sm font-bold uppercase tracking-[0.16em] text-[#FBF7FA]">
                  Mission Track Status
                </h2>
                <Link
                  href="/cases"
                  className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#D6A8C4] hover:text-[#F3CCDE]"
                >
                  Open Mission Console
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {missions.map((mission) => {
                  const progressMission = overview?.missions.find(
                    (m) => m.missionId === mission.id
                  );
                  const discovered =
                    progressMission?.investigation.discoveredCount ?? 0;

                  return (
                    <div
                      key={mission.id}
                      className="flex flex-col justify-between rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-5"
                    >
                      <div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#BA88AE]">
                            {MISSION_TRACK_META[mission.id]?.code ?? mission.id}
                          </span>
                          <MissionStatusBadge status={mission.status} />
                        </div>

                        <h3 className="mt-2.5 text-base font-bold text-[#FBF7FA]">
                          {mission.title}
                        </h3>
                        <p className="mt-1 text-xs text-[#B7A6B8]">
                          {MISSION_TRACK_META[mission.id]?.focusTag ??
                            mission.description}
                        </p>
                      </div>

                      <div className="mt-5 space-y-3 border-t border-[#63476A]/45 pt-4">
                        <div className="flex items-center justify-between font-mono text-xs text-[#D6A8C4]">
                          <span>
                            CLUES: {discovered} / {mission.totalClues}
                          </span>
                          <span className="font-bold text-[#F3CCDE]">
                            {mission.score} PTS
                          </span>
                        </div>

                        {mission.accessible ? (
                          <Link
                            href={`/play/${mission.id}`}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35]"
                          >
                            {mission.status === "completed"
                              ? "View Results"
                              : "Open Briefing"}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        ) : (
                          <div className="space-y-2">
                            <p className="text-[11px] text-[#817382]">
                              {mission.unlockRequirement ??
                                "Complete the previous mission to unlock."}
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

            {/* Achievements Summary */}
            <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Award className="h-5 w-5 text-[#D6A8C4]" />
                  <h2 className="text-lg font-bold text-[#FBF7FA]">
                    Safety Badges
                  </h2>
                </div>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-xs font-semibold text-[#BA88AE]">
                    {unlockedAchievementCodes.size} /{" "}
                    {Object.keys(ACHIEVEMENT_CATALOG).length} unlocked
                  </span>
                  <Link
                    href="/profile"
                    className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE] hover:text-white"
                  >
                    See all &rarr;
                  </Link>
                </div>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {Object.entries(ACHIEVEMENT_CATALOG).map(([code, meta]) => {
                  const unlocked = unlockedAchievementCodes.has(code);
                  return (
                    <div
                      key={code}
                      className={`rounded-xl border p-4 ${
                        unlocked
                          ? "border-[#D6A8C4]/55 bg-[#2D1D35]/70"
                          : "border-[#63476A]/45 bg-[#160F1D]/70 opacity-75"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                            unlocked
                              ? "border-[#D6A8C4]/50 bg-[#5B3765] text-[#F3CCDE]"
                              : "border-[#63476A]/50 bg-[#211629] text-[#817382]"
                          }`}
                        >
                          {unlocked ? (
                            <Award className="h-4 w-4" />
                          ) : (
                            <Lock className="h-3.5 w-3.5" />
                          )}
                        </span>
                        <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#BA88AE]">
                          {unlocked ? "Earned" : "Locked"}
                        </span>
                      </div>
                      <h3 className="mt-3 text-xs font-bold text-[#FBF7FA]">
                        {meta.title}
                      </h3>
                      <p className="mt-1 text-[11px] leading-relaxed text-[#B7A6B8]">
                        {meta.description}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          </>
        )}
      </div>
    </main>
  );
}

export default function DashboardPage() {
  return (
    <CyberPageShell>
      <SiteHeader />
      <Suspense fallback={<DashboardLoadingFallback />}>
        <DashboardContent />
      </Suspense>
      <SiteFooter />
    </CyberPageShell>
  );
}
