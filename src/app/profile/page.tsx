import { Suspense } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  LayoutDashboard,
  Lock,
  Mail,
  Puzzle,
  Search,
  Shield,
  User,
} from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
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
  title: "Profile & History",
  description:
    "View your Not Okay account details, mission history, and earned safety badges.",
};

function ProfileLoadingFallback() {
  return (
    <main className="flex flex-1 items-center justify-center px-4 py-16">
      <div className="space-y-3 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
          Loading your Not Okay profile...
        </p>
      </div>
    </main>
  );
}

async function ProfileContent() {
  let ctx: Awaited<ReturnType<typeof getAuthContext>> | null = null;
  let loadError: string | null = null;

  try {
    ctx = await getAuthContext();
  } catch {
    loadError = "Unable to verify your profile session right now.";
  }

  if (ctx && !ctx.isAuthenticated) {
    redirect("/login?next=/profile");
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
                Profile Unavailable
              </h1>
              <p className="mt-1 text-sm text-rose-200">
                {loadError ??
                  "Your account profile could not be loaded right now."}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/login?next=/profile"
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
  const displayInitial = (player.displayName || player.email || "N")
    .charAt(0)
    .toUpperCase();

  if (player.isGuest) {
    return (
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-4xl space-y-6">
          <header className="relative rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 text-[#FBF7FA] sm:p-8">
            <CornerBrackets />
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-xl border border-[#D6A8C4]/50 bg-[#2D1D35] font-mono text-xl font-bold text-[#F3CCDE]">
                  G
                </div>
                <div className="space-y-1">
                  <GuestModeBadge />
                  <h1 className="text-2xl font-bold">Guest Explorer Profile</h1>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#B7A6B8]">
                    Temporary preview session · No account records stored
                  </p>
                </div>
              </div>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-xs uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]" />
            </div>
          </header>

          <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6 sm:p-8">
            <h2 className="text-lg font-bold text-[#FBF7FA]">
              Guest Session Details
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#B7A6B8]">
              You are browsing Not Okay in Guest Preview mode. You can
              investigate{" "}
              <strong className="text-[#F3CCDE]">
                {GUEST_ACCESS_POLICY.allowedMissionIds.join(", ")}
              </strong>{" "}
              inside the interactive social simulation, while saved clues,
              puzzle scoring, and progressive unlocks require a registered
              account.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
              >
                Create Registered Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/play/mission-01"
                className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
              >
                Open Mission 01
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
    dataError = "Unable to load profile history right now.";
  }

  const earnedMap = new Map(
    (overview?.achievements ?? []).map((ach) => [ach.code, ach])
  );

  return (
    <main className="flex-1 px-4 py-10 sm:px-6">
      <div className="mx-auto max-w-6xl space-y-8">
        {/* Identity Banner */}
        <header className="relative rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 text-[#FBF7FA] shadow-[0_0_40px_rgba(91,55,101,0.2)] sm:p-8">
          <CornerBrackets />
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl border border-[#D6A8C4]/50 bg-[#2D1D35] font-mono text-2xl font-bold text-[#F3CCDE] shadow-[0_0_20px_rgba(214,168,196,0.18)]">
                {displayInitial}
              </div>
              <div className="space-y-1.5">
                <span className="inline-flex items-center gap-1.5 rounded border border-[#9E6899]/50 bg-[#160F1D] px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3CCDE]">
                  <Shield className="h-3 w-3 text-[#D6A8C4]" />
                  {player.role === "admin"
                    ? "Administrator"
                    : "Registered Investigator"}
                </span>
                <h1 className="text-2xl font-bold tracking-tight text-[#FBF7FA] sm:text-3xl">
                  {player.displayName || "Investigator"}
                </h1>
                {player.email && (
                  <p className="inline-flex items-center gap-1.5 font-mono text-xs text-[#B7A6B8]">
                    <Mail className="h-3.5 w-3.5 text-[#BA88AE]" />
                    {player.email}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Link>
              <Link
                href="/cases"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
              >
                <Compass className="h-3.5 w-3.5" />
                Missions
              </Link>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#B7A6B8] hover:border-[#BA88AE] hover:text-[#FBF7FA]" />
            </div>
          </div>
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
                  Learning history unavailable
                </h2>
                <p className="mt-1 text-xs text-rose-200">{dataError}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Account Details & Quick Links */}
            <aside className="space-y-6 lg:col-span-4">
              <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6">
                <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
                  <User className="h-4 w-4" />
                  Account Record
                </div>
                <dl className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-3 border-b border-[#63476A]/45 pb-2.5">
                    <dt className="text-[#B7A6B8]">Display Name</dt>
                    <dd className="font-semibold text-[#FBF7FA]">
                      {player.displayName || "Investigator"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#63476A]/45 pb-2.5">
                    <dt className="text-[#B7A6B8]">Email</dt>
                    <dd className="truncate font-medium text-[#FBF7FA]">
                      {player.email ?? "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#63476A]/45 pb-2.5">
                    <dt className="text-[#B7A6B8]">Verified Score</dt>
                    <dd className="font-mono font-bold text-[#F3CCDE]">
                      {overview?.totalScore ?? player.totalScore} PTS
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#63476A]/45 pb-2.5">
                    <dt className="text-[#B7A6B8]">Missions Completed</dt>
                    <dd className="font-mono font-semibold text-[#FBF7FA]">
                      {overview?.stats.completedMissionsCount ?? 0} /{" "}
                      {missions.length}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#B7A6B8]">Clues &amp; Puzzles</dt>
                    <dd className="font-mono font-semibold text-[#FBF7FA]">
                      {overview?.stats.discoveredCluesCount ?? 0} clues ·{" "}
                      {overview?.stats.solvedPuzzlesCount ?? 0} puzzles
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 rounded-xl border border-[#63476A]/45 bg-[#160F1D]/80 p-3 text-[11px] leading-relaxed text-[#B7A6B8]">
                  Scores, clues, and mission completions are verified on the
                  server and automatically saved to your Not Okay account.
                </p>
              </section>

              <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/85 p-6">
                <h2 className="font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F3CCDE]">
                  Continue Exploring
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
                  Jump back into your cases or review digital safety frameworks
                  in the Learning Center.
                </p>
                <div className="mt-4 space-y-2">
                  <Link
                    href="/cases"
                    className="flex items-center justify-between rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE] hover:bg-[#2D1D35]"
                  >
                    <span>Browse All Missions</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/resources"
                    className="flex items-center justify-between rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE] hover:bg-[#2D1D35]"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-[#BA88AE]" />
                      Safety Learning Center
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </section>
            </aside>

            {/* Right Column: Mission History & Achievements */}
            <div className="space-y-6 lg:col-span-8">
              <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6 sm:p-7">
                <div>
                  <h2 className="text-lg font-bold text-[#FBF7FA]">
                    Mission Investigation History
                  </h2>
                  <p className="text-xs text-[#B7A6B8]">
                    Detailed breakdown of your progress across every Not Okay
                    scenario.
                  </p>
                </div>

                <div className="mt-5 space-y-4">
                  {missions.map((mission) => {
                    const ovMission = overview?.missions.find(
                      (m) => m.missionId === mission.id
                    );
                    const trackMeta = MISSION_TRACK_META[mission.id];
                    const discovered =
                      ovMission?.investigation.discoveredCount ?? 0;
                    const solvedPuzzles =
                      ovMission?.solvedPuzzleIds.length ?? 0;

                    return (
                      <article
                        key={mission.id}
                        className="rounded-xl border border-[#63476A]/60 bg-[#160F1D]/85 p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-[#BA88AE]">
                                {trackMeta?.code ?? mission.id}
                              </span>
                              <MissionStatusBadge status={mission.status} />
                              <DifficultyBadge
                                difficulty={mission.difficulty}
                              />
                            </div>
                            <h3 className="mt-2 text-base font-bold text-[#FBF7FA]">
                              {mission.title}
                            </h3>
                            {trackMeta && (
                              <p className="text-xs text-[#B7A6B8]">
                                Focus: {trackMeta.focusTag}
                              </p>
                            )}
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="font-mono text-lg font-bold text-[#F3CCDE]">
                              {mission.score} pts
                            </p>
                            <p className="font-mono text-[10px] uppercase tracking-wider text-[#817382]">
                              {ovMission?.completedAt
                                ? `Completed ${formatShortDate(ovMission.completedAt)}`
                                : mission.status === "in_progress"
                                  ? "In progress"
                                  : mission.accessible
                                    ? "Ready"
                                    : "Locked"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#63476A]/45 pt-3 text-xs">
                          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-[#D6A8C4]">
                            <span className="inline-flex items-center gap-1.5">
                              <Search className="h-3.5 w-3.5 text-[#BA88AE]" />
                              {discovered} / {mission.totalClues} clues
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Puzzle className="h-3.5 w-3.5 text-[#BA88AE]" />
                              {solvedPuzzles} / {mission.puzzleIds.length}{" "}
                              puzzles
                            </span>
                          </div>

                          {mission.accessible ? (
                            <Link
                              href={
                                mission.status === "completed"
                                  ? `/play/${mission.id}/results`
                                  : `/play/${mission.id}`
                              }
                              className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:text-white"
                            >
                              {mission.status === "completed"
                                ? "View Debrief"
                                : "Open Case"}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-[#817382]">
                              <Lock className="h-3.5 w-3.5" />
                              Prerequisite required
                            </span>
                          )}
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>

              <section className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6 sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-[#D6A8C4]" />
                    <h2 className="text-lg font-bold text-[#FBF7FA]">
                      Badges &amp; Milestones
                    </h2>
                  </div>
                  <span className="rounded border border-[#63476A] bg-[#160F1D] px-3 py-1 font-mono text-[11px] font-semibold text-[#F3CCDE]">
                    {earnedMap.size} / {Object.keys(ACHIEVEMENT_CATALOG).length}{" "}
                    unlocked
                  </span>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2">
                  {Object.entries(ACHIEVEMENT_CATALOG).map(([code, meta]) => {
                    const earned = earnedMap.get(code);
                    return (
                      <div
                        key={code}
                        className={`rounded-xl border p-4 ${
                          earned
                            ? "border-[#D6A8C4]/55 bg-[#2D1D35]/70"
                            : "border-[#63476A]/45 bg-[#160F1D]/70 opacity-75"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-lg border ${
                              earned
                                ? "border-[#D6A8C4]/50 bg-[#5B3765] text-[#F3CCDE]"
                                : "border-[#63476A]/50 bg-[#211629] text-[#817382]"
                            }`}
                          >
                            {earned ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[#BA88AE]">
                            {meta.category}
                          </span>
                        </div>
                        <h3 className="mt-3 text-sm font-bold text-[#FBF7FA]">
                          {meta.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#B7A6B8]">
                          {meta.description}
                        </p>
                        {earned && (
                          <p className="mt-2 font-mono text-[10px] uppercase tracking-wider text-[#D6A8C4]">
                            Unlocked {formatShortDate(earned.unlockedAt)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}

export default function ProfilePage() {
  return (
    <CyberPageShell>
      <SiteHeader />
      <Suspense fallback={<ProfileLoadingFallback />}>
        <ProfileContent />
      </Suspense>
      <SiteFooter />
    </CyberPageShell>
  );
}
