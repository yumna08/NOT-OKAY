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
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#5B3765] border-t-transparent" />
        <p className="text-sm font-medium text-[#817382]">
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
        <div className="mx-auto max-w-2xl rounded-3xl border border-rose-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="flex items-start gap-3 text-rose-700">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-bold text-[#38263D]">
                Profile Unavailable
              </h1>
              <p className="mt-1 text-sm text-rose-800">
                {loadError ??
                  "Your account profile could not be loaded right now."}
              </p>
            </div>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Link
              href="/login?next=/profile"
              className="rounded-xl bg-[#5B3765] px-4 py-2 text-xs font-semibold text-white hover:bg-[#9E6899]"
            >
              Return to Sign In
            </Link>
            <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-2 text-xs font-semibold text-[#5B3765]" />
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
          <header className="rounded-3xl bg-[#5B3765] p-6 text-white shadow-md sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3CCDE] text-xl font-bold text-[#5B3765]">
                  G
                </div>
                <div className="space-y-1">
                  <GuestModeBadge />
                  <h1 className="text-2xl font-bold">Guest Explorer Profile</h1>
                  <p className="text-xs text-[#F3CCDE]">
                    Temporary preview session · No account records stored
                  </p>
                </div>
              </div>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6A8C4]/40 bg-white/10 px-4 py-2 text-xs font-semibold text-white hover:bg-white/20" />
            </div>
          </header>

          <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-8">
            <h2 className="text-lg font-bold text-[#5B3765]">
              Guest Session Details
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#817382]">
              You are browsing Not Okay in Guest Preview mode. You can investigate{" "}
              <strong className="text-[#38263D]">
                {GUEST_ACCESS_POLICY.allowedMissionIds.join(", ")}
              </strong>{" "}
              inside the interactive social simulation, while saved clues,
              puzzle scoring, and progressive unlocks require a registered
              account.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#9E6899]"
              >
                Create Registered Account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                href="/play/mission-01"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-5 py-2.5 text-sm font-semibold text-[#5B3765] hover:bg-[#F3CCDE]"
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
        <header className="rounded-3xl bg-gradient-to-br from-[#5B3765] to-[#744880] p-6 text-white shadow-md sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl border border-[#F3CCDE]/40 bg-[#F3CCDE] text-2xl font-bold text-[#5B3765] shadow-xs">
                {displayInitial}
              </div>
              <div className="space-y-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE]">
                    <Shield className="h-3 w-3" />
                    {player.role === "admin"
                      ? "Administrator"
                      : "Registered Investigator"}
                  </span>
                </div>
                <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                  {player.displayName || "Investigator"}
                </h1>
                {player.email && (
                  <p className="inline-flex items-center gap-1.5 text-xs text-[#F3CCDE]/90">
                    <Mail className="h-3.5 w-3.5" />
                    {player.email}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F3CCDE]"
              >
                <LayoutDashboard className="h-3.5 w-3.5" />
                Dashboard
              </Link>
              <Link
                href="/cases"
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-white/20"
              >
                <Compass className="h-3.5 w-3.5" />
                Missions
              </Link>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#F3CCDE]/35 bg-[#5B3765] px-4 py-2 text-xs font-semibold text-[#F3CCDE] transition-colors hover:bg-[#38263D]" />
            </div>
          </div>
        </header>

        {dataError ? (
          <div
            role="alert"
            className="rounded-3xl border border-rose-200 bg-white p-6 shadow-xs"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h2 className="text-base font-bold text-[#38263D]">
                  Learning history unavailable
                </h2>
                <p className="mt-1 text-xs text-rose-800">{dataError}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Column: Account Details & Quick Links */}
            <aside className="space-y-6 lg:col-span-4">
              <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#9E6899]">
                  <User className="h-4 w-4" />
                  Account Record
                </div>
                <dl className="mt-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-3 border-b border-[#EADCE7] pb-2.5">
                    <dt className="text-[#817382]">Display Name</dt>
                    <dd className="font-semibold text-[#38263D]">
                      {player.displayName || "Investigator"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#EADCE7] pb-2.5">
                    <dt className="text-[#817382]">Email</dt>
                    <dd className="truncate font-medium text-[#38263D]">
                      {player.email ?? "—"}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#EADCE7] pb-2.5">
                    <dt className="text-[#817382]">Verified Score</dt>
                    <dd className="font-bold text-[#5B3765]">
                      {overview?.totalScore ?? player.totalScore} pts
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-b border-[#EADCE7] pb-2.5">
                    <dt className="text-[#817382]">Missions Completed</dt>
                    <dd className="font-semibold text-[#38263D]">
                      {overview?.stats.completedMissionsCount ?? 0} /{" "}
                      {missions.length}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <dt className="text-[#817382]">Clues &amp; Puzzles</dt>
                    <dd className="font-semibold text-[#38263D]">
                      {overview?.stats.discoveredCluesCount ?? 0} clues ·{" "}
                      {overview?.stats.solvedPuzzlesCount ?? 0} puzzles
                    </dd>
                  </div>
                </dl>
                <p className="mt-4 rounded-2xl bg-[#FBF7FA] p-3 text-[11px] leading-relaxed text-[#817382]">
                  Scores, clues, and mission completions are verified on the
                  server and automatically saved to your Not Okay account.
                </p>
              </section>

              <section className="rounded-3xl border border-[#EADCE7] bg-[#F7EDF3] p-6">
                <h2 className="text-sm font-bold text-[#5B3765]">
                  Continue Exploring
                </h2>
                <p className="mt-1 text-xs leading-relaxed text-[#817382]">
                  Jump back into your cases or review digital safety frameworks
                  in the Learning Center.
                </p>
                <div className="mt-4 space-y-2">
                  <Link
                    href="/cases"
                    className="flex items-center justify-between rounded-xl border border-[#EADCE7] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]/50"
                  >
                    <span>Browse All Missions</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link
                    href="/resources"
                    className="flex items-center justify-between rounded-xl border border-[#EADCE7] bg-white px-3.5 py-2.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]/50"
                  >
                    <span className="inline-flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 text-[#9E6899]" />
                      Safety Learning Center
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </section>
            </aside>

            {/* Right Column: Mission History & Achievements */}
            <div className="space-y-6 lg:col-span-8">
              <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[#5B3765]">
                      Mission Investigation History
                    </h2>
                    <p className="text-xs text-[#817382]">
                      Detailed breakdown of your progress across every Not Okay
                      scenario.
                    </p>
                  </div>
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
                        className="rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                                {trackMeta?.code ?? mission.id}
                              </span>
                              <MissionStatusBadge status={mission.status} />
                              <DifficultyBadge
                                difficulty={mission.difficulty}
                              />
                            </div>
                            <h3 className="mt-2 text-base font-bold text-[#5B3765]">
                              {mission.title}
                            </h3>
                            {trackMeta && (
                              <p className="text-xs font-medium text-[#817382]">
                                Focus: {trackMeta.focusTag}
                              </p>
                            )}
                          </div>

                          <div className="text-left sm:text-right">
                            <p className="text-lg font-bold text-[#5B3765]">
                              {mission.score} pts
                            </p>
                            <p className="text-[11px] text-[#817382]">
                              {ovMission?.completedAt
                                ? `Completed ${formatShortDate(ovMission.completedAt)}`
                                : mission.status === "in_progress"
                                  ? "Investigation in progress"
                                  : mission.accessible
                                    ? "Ready to investigate"
                                    : "Locked"}
                            </p>
                          </div>
                        </div>

                        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[#EADCE7] pt-3 text-xs">
                          <div className="flex flex-wrap items-center gap-4 text-[#38263D]">
                            <span className="inline-flex items-center gap-1.5">
                              <Search className="h-3.5 w-3.5 text-[#9E6899]" />
                              {discovered} / {mission.totalClues} clues
                            </span>
                            <span className="inline-flex items-center gap-1.5">
                              <Puzzle className="h-3.5 w-3.5 text-[#9E6899]" />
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
                              className="inline-flex items-center gap-1.5 font-semibold text-[#5B3765] hover:text-[#9E6899]"
                            >
                              {mission.status === "completed"
                                ? "View Debrief"
                                : "Open Case"}
                              <ArrowRight className="h-3.5 w-3.5" />
                            </Link>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-[#817382]">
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

              <section className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Award className="h-5 w-5 text-[#9E6899]" />
                    <h2 className="text-lg font-bold text-[#5B3765]">
                      Badges &amp; Milestones
                    </h2>
                  </div>
                  <span className="rounded-full bg-[#F7EDF3] px-3 py-1 text-xs font-semibold text-[#5B3765]">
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
                        className={`rounded-2xl border p-4 ${
                          earned
                            ? "border-[#D6A8C4] bg-[#F3CCDE]/35"
                            : "border-[#EADCE7] bg-[#FBF7FA] opacity-75"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span
                            className={`inline-flex h-8 w-8 items-center justify-center rounded-xl ${
                              earned
                                ? "bg-[#5B3765] text-white"
                                : "bg-[#F7EDF3] text-[#817382]"
                            }`}
                          >
                            {earned ? (
                              <CheckCircle2 className="h-4 w-4" />
                            ) : (
                              <Lock className="h-3.5 w-3.5" />
                            )}
                          </span>
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9E6899]">
                            {meta.category}
                          </span>
                        </div>
                        <h3 className="mt-3 text-sm font-bold text-[#38263D]">
                          {meta.title}
                        </h3>
                        <p className="mt-1 text-xs leading-relaxed text-[#817382]">
                          {meta.description}
                        </p>
                        {earned && (
                          <p className="mt-2 text-[11px] font-medium text-[#5B3765]">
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
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <Suspense fallback={<ProfileLoadingFallback />}>
        <ProfileContent />
      </Suspense>
      <SiteFooter />
    </div>
  );
}
