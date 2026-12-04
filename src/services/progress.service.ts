import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getAllMissions,
  getClueById,
  getMissionById,
} from "../features/echo/services/scenario.service";
import {
  buildPlayerAchievementCatalogView,
  getAchievementDefinition,
} from "../lib/scoring/achievements";
import { getServerPuzzlesByMission } from "../lib/scoring/puzzle-registry";
import {
  calculateMissionScoreBreakdown,
  evaluateAchievementsForMission,
} from "../lib/scoring/scoring.service";
import type { Database, MissionProgressStatus } from "../types/database";
import type { DiscoveredClue, EchoClue, InvestigationProgress } from "../types/investigation";
import type {
  MissionScoreBreakdown,
  PlayerAchievementItem,
} from "../types/progression";
import {
  getMissionAccessMap,
  isMissionAccessibleForPlayer,
  MISSION_ORDER,
  resolveMission,
  type MissionServiceResult,
} from "./mission.service";

type DiscoveredClueRow = Database["public"]["Tables"]["discovered_clues"]["Row"];
type MissionProgressRow =
  Database["public"]["Tables"]["player_mission_progress"]["Row"];
type PuzzleCompletionRow =
  Database["public"]["Tables"]["puzzle_completions"]["Row"];
type AchievementRow =
  Database["public"]["Tables"]["player_achievements"]["Row"];

export interface PlayerProgressOverview {
  userId: string;
  totalScore: number;
  currentMissionId: string | null;
  stats: {
    discoveredCluesCount: number;
    totalCluesCount: number;
    completedMissionsCount: number;
    totalMissionsCount: number;
    solvedPuzzlesCount: number;
    totalPuzzlesCount: number;
    achievementsCount: number;
    totalAchievementsCount: number;
    overallCompletionPercentage: number;
  };
  missions: Array<{
    missionId: string;
    slug: string;
    title: string;
    status: MissionProgressStatus;
    accessible: boolean;
    unlockRequirement: string | null;
    score: number;
    scoreBreakdown: MissionScoreBreakdown;
    completedAt: string | null;
    investigation: InvestigationProgress;
    solvedPuzzleIds: string[];
    totalPuzzlesCount: number;
  }>;
  achievements: Array<{
    code: string;
    missionId: string | null;
    unlockedAt: string;
  }>;
  achievementCatalog: PlayerAchievementItem[];
}

function rowToDiscoveredClue(row: DiscoveredClueRow): DiscoveredClue | null {
  const clue = getClueById(row.clue_id);
  if (!clue || clue.missionId !== row.mission_id) return null;
  return {
    clueId: clue.id,
    missionId: clue.missionId,
    sourceType: clue.sourceType,
    sourceId: clue.sourceId,
    title: clue.title,
    description: clue.description,
    evidence: clue.evidence,
    discoveredAt: row.discovered_at,
  };
}

function buildInvestigationProgressForMission(
  missionId: string,
  rows: readonly DiscoveredClueRow[]
): InvestigationProgress {
  const mission = getMissionById(missionId);
  const totalClues = mission?.clues.length ?? 0;
  const discoveredClues: DiscoveredClue[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    if (row.mission_id !== missionId || seen.has(row.clue_id)) continue;
    const mapped = rowToDiscoveredClue(row);
    if (!mapped) continue;
    seen.add(row.clue_id);
    discoveredClues.push(mapped);
  }

  const discoveredClueIds = discoveredClues.map((c) => c.clueId);
  const discoveredCount = discoveredClueIds.length;
  const remainingCount = Math.max(0, totalClues - discoveredCount);
  const completionPercentage =
    totalClues === 0 ? 0 : Math.round((discoveredCount / totalClues) * 100);

  return {
    missionId,
    discoveredClueIds,
    discoveredClues,
    totalClues,
    discoveredCount,
    remainingCount,
    completionPercentage,
  };
}

export async function recalculateScoresAndAchievements(
  supabase: SupabaseClient<Database>,
  userId: string,
  missionId: string
): Promise<{
  missionScore: number;
  totalScore: number;
  scoreBreakdown: MissionScoreBreakdown;
  newlyUnlockedAchievements: PlayerAchievementItem[];
}> {
  const mission = getMissionById(missionId);
  if (!mission) {
    return {
      missionScore: 0,
      totalScore: 0,
      scoreBreakdown: {
        cluePoints: 0,
        puzzlePoints: 0,
        completionBonus: 0,
        totalMissionScore: 0,
      },
      newlyUnlockedAchievements: [],
    };
  }

  const [
    { data: clueRows },
    { data: completionRows },
    { data: missionRows },
    { data: existingAchRows },
  ] = await Promise.all([
    supabase
      .from("discovered_clues")
      .select("*")
      .eq("user_id", userId)
      .eq("mission_id", missionId),
    supabase
      .from("puzzle_completions")
      .select("*")
      .eq("user_id", userId)
      .eq("mission_id", missionId),
    supabase
      .from("player_mission_progress")
      .select("*")
      .eq("user_id", userId),
    supabase
      .from("player_achievements")
      .select("achievement_code")
      .eq("user_id", userId),
  ]);

  const discoveredList = (clueRows ?? []) as DiscoveredClueRow[];
  const puzzleList = (completionRows ?? []) as PuzzleCompletionRow[];
  const allMissionRows = (missionRows ?? []) as MissionProgressRow[];
  const existingAchCodes = new Set(
    ((existingAchRows ?? []) as Array<{ achievement_code: string }>).map(
      (a) => a.achievement_code
    )
  );

  const currentMissionRow = allMissionRows.find(
    (r) => r.mission_id === missionId
  );
  const puzzlePointsAwarded = puzzleList.reduce(
    (sum, p) => sum + p.points_awarded,
    0
  );
  const completionRewarded = Boolean(currentMissionRow?.completion_rewarded);

  const scoreBreakdown = calculateMissionScoreBreakdown({
    discoveredCluesCount: discoveredList.length,
    puzzlePointsAwarded,
    completionRewarded,
  });
  const missionScore = scoreBreakdown.totalMissionScore;

  if (currentMissionRow) {
    await supabase
      .from("player_mission_progress")
      .update({ score: missionScore })
      .eq("user_id", userId)
      .eq("mission_id", missionId);
  } else {
    await supabase.from("player_mission_progress").upsert(
      {
        user_id: userId,
        mission_id: missionId,
        status: "in_progress",
        score: missionScore,
      },
      { onConflict: "user_id,mission_id" }
    );
  }

  const completedMissionsCount = allMissionRows.filter(
    (r) => r.status === "completed"
  ).length;
  const achievementCodes = evaluateAchievementsForMission({
    missionId,
    discoveredCluesCount: discoveredList.length,
    totalMissionClues: mission.clues.length,
    missionCompleted: currentMissionRow?.status === "completed",
    completedMissionsCount,
    solvedPuzzlesCount: puzzleList.length,
  });

  const newlyUnlockedCodes = achievementCodes.filter(
    (code) => !existingAchCodes.has(code)
  );
  const nowIso = new Date().toISOString();
  const newlyUnlockedAchievements: PlayerAchievementItem[] = [];

  if (newlyUnlockedCodes.length > 0) {
    await supabase.from("player_achievements").upsert(
      newlyUnlockedCodes.map((code) => ({
        user_id: userId,
        achievement_code: code,
        mission_id:
          code === "ctrl_her_graduate" ||
          code === "first_clue_found" ||
          code === "first_puzzle_solved"
            ? null
            : missionId,
        unlocked_at: nowIso,
      })),
      { onConflict: "user_id,achievement_code" }
    );

    for (const code of newlyUnlockedCodes) {
      const def = getAchievementDefinition(code);
      if (def) {
        newlyUnlockedAchievements.push({
          ...def,
          unlocked: true,
          unlockedAt: nowIso,
        });
      }
    }
  }

  const { data: refreshedMissions } = await supabase
    .from("player_mission_progress")
    .select("score")
    .eq("user_id", userId);

  const refreshedScores = (refreshedMissions ?? []) as Array<{ score: number }>;
  const totalScore = refreshedScores.reduce((sum, m) => sum + m.score, 0);

  await supabase
    .from("player_profiles")
    .update({ total_score: totalScore })
    .eq("id", userId);

  return {
    missionScore,
    totalScore,
    scoreBreakdown,
    newlyUnlockedAchievements,
  };
}

export async function getPlayerProgressOverview(
  supabase: SupabaseClient<Database>,
  userId: string,
  filterMissionId?: string
): Promise<PlayerProgressOverview> {
  const [
    { data: missionRows },
    { data: clueRows },
    { data: puzzleRows },
    { data: achievementRows },
  ] = await Promise.all([
    supabase
      .from("player_mission_progress")
      .select("*")
      .eq("user_id", userId),
    supabase.from("discovered_clues").select("*").eq("user_id", userId),
    supabase.from("puzzle_completions").select("*").eq("user_id", userId),
    supabase.from("player_achievements").select("*").eq("user_id", userId),
  ]);

  const progressMap = new Map(
    ((missionRows ?? []) as MissionProgressRow[]).map((r) => [r.mission_id, r])
  );
  const allClueRows = (clueRows ?? []) as DiscoveredClueRow[];
  const allPuzzleRows = (puzzleRows ?? []) as PuzzleCompletionRow[];
  const allAchievements = (achievementRows ?? []) as AchievementRow[];

  const allPlatformMissions = getAllMissions();
  const missionsToInclude = filterMissionId
    ? allPlatformMissions.filter((m) => m.id === filterMissionId)
    : allPlatformMissions;

  const missions = missionsToInclude.map((mission) => {
    const access = isMissionAccessibleForPlayer(mission.id, userId, progressMap);
    const row = progressMap.get(mission.id);
    const missionPuzzleRows = allPuzzleRows.filter(
      (p) => p.mission_id === mission.id
    );
    const solvedPuzzleIds = missionPuzzleRows.map((p) => p.puzzle_id);
    const puzzlePointsAwarded = missionPuzzleRows.reduce(
      (sum, p) => sum + p.points_awarded,
      0
    );
    const investigation = buildInvestigationProgressForMission(
      mission.id,
      allClueRows
    );
    const scoreBreakdown = calculateMissionScoreBreakdown({
      discoveredCluesCount: investigation.discoveredCount,
      puzzlePointsAwarded,
      completionRewarded: Boolean(row?.completion_rewarded),
    });

    return {
      missionId: mission.id,
      slug: mission.slug,
      title: mission.title,
      status: access.status,
      accessible: access.accessible,
      unlockRequirement: access.unlockRequirement,
      score: row?.score ?? scoreBreakdown.totalMissionScore,
      scoreBreakdown,
      completedAt: row?.completed_at ?? null,
      investigation,
      solvedPuzzleIds,
      totalPuzzlesCount: getServerPuzzlesByMission(mission.id).length,
    };
  });

  const allMissionRows = (missionRows ?? []) as MissionProgressRow[];
  const totalScore = allMissionRows.reduce((sum, r) => sum + r.score, 0);
  const completedMissionsCount = allMissionRows.filter(
    (r) => r.status === "completed"
  ).length;
  const totalCluesCount = allPlatformMissions.reduce(
    (sum, m) => sum + m.clues.length,
    0
  );
  const totalPuzzlesCount = allPlatformMissions.reduce(
    (sum, m) => sum + getServerPuzzlesByMission(m.id).length,
    0
  );
  const totalUnits = totalCluesCount + totalPuzzlesCount;
  const completedUnits = allClueRows.length + allPuzzleRows.length;
  const overallCompletionPercentage =
    totalUnits === 0 ? 0 : Math.min(100, Math.round((completedUnits / totalUnits) * 100));

  const mappedAchievements = allAchievements.map((a) => ({
    code: a.achievement_code,
    missionId: a.mission_id,
    unlockedAt: a.unlocked_at,
  }));
  const achievementCatalog =
    buildPlayerAchievementCatalogView(mappedAchievements);

  const activeMission =
    allPlatformMissions.find((m) => {
      const access = isMissionAccessibleForPlayer(m.id, userId, progressMap);
      return access.accessible && access.status !== "completed";
    }) ??
    allPlatformMissions[allPlatformMissions.length - 1] ??
    null;

  return {
    userId,
    totalScore,
    currentMissionId: activeMission?.id ?? null,
    stats: {
      discoveredCluesCount: allClueRows.length,
      totalCluesCount,
      completedMissionsCount,
      totalMissionsCount: allPlatformMissions.length,
      solvedPuzzlesCount: allPuzzleRows.length,
      totalPuzzlesCount,
      achievementsCount: allAchievements.length,
      totalAchievementsCount: achievementCatalog.length,
      overallCompletionPercentage,
    },
    missions,
    achievements: mappedAchievements,
    achievementCatalog,
  };
}

export async function recordClueDiscoveryForPlayer(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: {
    missionId: string;
    sourceType: EchoClue["sourceType"];
    sourceId: string;
    clueId: string;
  }
): Promise<
  MissionServiceResult<{
    status: "newly_collected" | "already_discovered";
    message: string;
    clue: DiscoveredClue;
    progress: InvestigationProgress;
    totalScore: number;
    newlyUnlockedAchievements?: PlayerAchievementItem[];
  }>
> {
  const mission = getMissionById(input.missionId);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${input.missionId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(mission.id, userId, progressMap);
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const clue = getClueById(input.clueId);
  if (
    !clue ||
    clue.missionId !== mission.id ||
    clue.sourceType !== input.sourceType ||
    clue.sourceId !== input.sourceId
  ) {
    return {
      ok: false,
      code: "INVALID_CLUE_REFERENCE",
      message: "Clue does not belong to the specified mission and source.",
      status: 400,
    };
  }

  const { data: existingClue } = await supabase
    .from("discovered_clues")
    .select("*")
    .eq("user_id", userId)
    .eq("mission_id", mission.id)
    .eq("clue_id", clue.id)
    .maybeSingle();

  const existingRow = existingClue as DiscoveredClueRow | null;
  if (existingRow) {
    const overview = await getPlayerProgressOverview(
      supabase,
      userId,
      mission.id
    );
    return {
      ok: true,
      data: {
        status: "already_discovered",
        message: "You have already collected this clue.",
        clue: rowToDiscoveredClue(existingRow) ?? {
          clueId: clue.id,
          missionId: clue.missionId,
          sourceType: clue.sourceType,
          sourceId: clue.sourceId,
          title: clue.title,
          description: clue.description,
          evidence: clue.evidence,
          discoveredAt: existingRow.discovered_at,
        },
        progress: overview.missions[0]!.investigation,
        totalScore: overview.totalScore,
      },
    };
  }

  const nowIso = new Date().toISOString();
  const { error: insertError } = await supabase
    .from("discovered_clues")
    .insert({
      user_id: userId,
      mission_id: mission.id,
      clue_id: clue.id,
      source_type: clue.sourceType,
      source_id: clue.sourceId,
      discovered_at: nowIso,
    });

  if (insertError) {
    // Handle concurrent duplicate gracefully (23505)
    if (insertError.code === "23505") {
      const overview = await getPlayerProgressOverview(
        supabase,
        userId,
        mission.id
      );
      return {
        ok: true,
        data: {
          status: "already_discovered",
          message: "You have already collected this clue.",
          clue: {
            clueId: clue.id,
            missionId: clue.missionId,
            sourceType: clue.sourceType,
            sourceId: clue.sourceId,
            title: clue.title,
            description: clue.description,
            evidence: clue.evidence,
            discoveredAt: nowIso,
          },
          progress: overview.missions[0]!.investigation,
          totalScore: overview.totalScore,
        },
      };
    }

    return {
      ok: false,
      code: "CLUE_PERSIST_FAILED",
      message: "Failed to persist clue discovery.",
      status: 500,
    };
  }

  const existingMissionRow = progressMap.get(mission.id);
  if (!existingMissionRow) {
    await supabase.from("player_mission_progress").upsert(
      {
        user_id: userId,
        mission_id: mission.id,
        status: "in_progress",
        started_at: nowIso,
      },
      { onConflict: "user_id,mission_id" }
    );
  } else if (existingMissionRow.status === "unlocked") {
    await supabase
      .from("player_mission_progress")
      .update({
        status: "in_progress",
        started_at: existingMissionRow.started_at ?? nowIso,
      })
      .eq("user_id", userId)
      .eq("mission_id", mission.id);
  }

  const { totalScore, newlyUnlockedAchievements } =
    await recalculateScoresAndAchievements(supabase, userId, mission.id);
  const overview = await getPlayerProgressOverview(
    supabase,
    userId,
    mission.id
  );

  return {
    ok: true,
    data: {
      status: "newly_collected",
      message: `Evidence collected: ${clue.title}`,
      clue: {
        clueId: clue.id,
        missionId: clue.missionId,
        sourceType: clue.sourceType,
        sourceId: clue.sourceId,
        title: clue.title,
        description: clue.description,
        evidence: clue.evidence,
        discoveredAt: nowIso,
      },
      progress: overview.missions[0]!.investigation,
      totalScore,
      newlyUnlockedAchievements,
    },
  };
}

export async function reconcileLocalCluesForPlayer(
  supabase: SupabaseClient<Database>,
  userId: string,
  input: { missionId: string; clueIds: string[] }
): Promise<
  MissionServiceResult<{
    syncedCount: number;
    rejectedCount: number;
    progress: InvestigationProgress;
    totalScore: number;
  }>
> {
  const mission = getMissionById(input.missionId);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${input.missionId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(mission.id, userId, progressMap);
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const missionClueMap = new Map(mission.clues.map((c) => [c.id, c]));
  const uniqueIds = [...new Set(input.clueIds)];

  let syncedCount = 0;
  let rejectedCount = 0;

  for (const clueId of uniqueIds) {
    const clue = missionClueMap.get(clueId);
    if (!clue) {
      rejectedCount++;
      continue;
    }
    const res = await recordClueDiscoveryForPlayer(supabase, userId, {
      missionId: mission.id,
      sourceType: clue.sourceType,
      sourceId: clue.sourceId,
      clueId: clue.id,
    });
    if (res.ok && res.data.status === "newly_collected") {
      syncedCount++;
    }
  }

  const overview = await getPlayerProgressOverview(
    supabase,
    userId,
    mission.id
  );
  return {
    ok: true,
    data: {
      syncedCount,
      rejectedCount,
      progress: overview.missions[0]!.investigation,
      totalScore: overview.totalScore,
    },
  };
}

export async function completeMissionForPlayer(
  supabase: SupabaseClient<Database>,
  userId: string,
  idOrSlug: string
): Promise<
  MissionServiceResult<{
    missionId: string;
    alreadyCompleted: boolean;
    bonusAwarded: number;
    missionScore: number;
    totalScore: number;
    unlockedNextMissionId: string | null;
    scoreBreakdown?: MissionScoreBreakdown;
    newlyUnlockedAchievements?: PlayerAchievementItem[];
  }>
> {
  const mission = resolveMission(idOrSlug);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${idOrSlug}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(mission.id, userId, progressMap);
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const existingRow = progressMap.get(mission.id);
  if (existingRow?.status === "completed" && existingRow.completion_rewarded) {
    const overview = await getPlayerProgressOverview(
      supabase,
      userId,
      mission.id
    );
    return {
      ok: true,
      data: {
        missionId: mission.id,
        alreadyCompleted: true,
        bonusAwarded: 0,
        missionScore: existingRow.score,
        totalScore: overview.totalScore,
        unlockedNextMissionId: null,
        scoreBreakdown: overview.missions[0]?.scoreBreakdown,
        newlyUnlockedAchievements: [],
      },
    };
  }

  // Verify required clues & mission puzzles are solved on the server
  const [{ data: clueRows }, { data: puzzleRows }] = await Promise.all([
    supabase
      .from("discovered_clues")
      .select("clue_id")
      .eq("user_id", userId)
      .eq("mission_id", mission.id),
    supabase
      .from("puzzle_completions")
      .select("puzzle_id")
      .eq("user_id", userId)
      .eq("mission_id", mission.id),
  ]);

  const discoveredCount = (clueRows ?? []).length;
  if (discoveredCount < mission.clues.length) {
    return {
      ok: false,
      code: "INVESTIGATION_INCOMPLETE",
      message: `Collect all ${mission.clues.length} clues before completing ${mission.title}.`,
      status: 409,
    };
  }

  const missionPuzzles = getServerPuzzlesByMission(mission.id);
  const solvedIds = new Set(
    ((puzzleRows ?? []) as Array<{ puzzle_id: string }>).map((p) => p.puzzle_id)
  );
  const unsolvedPuzzles = missionPuzzles.filter((p) => !solvedIds.has(p.id));
  if (unsolvedPuzzles.length > 0) {
    return {
      ok: false,
      code: "PUZZLES_INCOMPLETE",
      message: `Solve all mission puzzles before completing ${mission.title}.`,
      status: 409,
    };
  }

  const nowIso = new Date().toISOString();
  await supabase.from("player_mission_progress").upsert(
    {
      user_id: userId,
      mission_id: mission.id,
      status: "completed",
      completed_at: existingRow?.completed_at ?? nowIso,
      completion_rewarded: true,
    },
    { onConflict: "user_id,mission_id" }
  );

  // Unlock next sequential mission automatically
  const idx = MISSION_ORDER.indexOf(
    mission.id as (typeof MISSION_ORDER)[number]
  );
  const nextMissionId =
    idx >= 0 && idx + 1 < MISSION_ORDER.length ? MISSION_ORDER[idx + 1] : null;
  if (nextMissionId && !progressMap.has(nextMissionId)) {
    await supabase.from("player_mission_progress").upsert(
      {
        user_id: userId,
        mission_id: nextMissionId,
        status: "unlocked",
      },
      { onConflict: "user_id,mission_id" }
    );
  }

  const {
    missionScore,
    totalScore,
    scoreBreakdown,
    newlyUnlockedAchievements,
  } = await recalculateScoresAndAchievements(supabase, userId, mission.id);

  return {
    ok: true,
    data: {
      missionId: mission.id,
      alreadyCompleted: false,
      bonusAwarded: 100,
      missionScore,
      totalScore,
      unlockedNextMissionId: nextMissionId,
      scoreBreakdown,
      newlyUnlockedAchievements,
    },
  };
}
