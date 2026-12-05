import { and, eq, inArray, sql } from "drizzle-orm";
import {
  getAllMissions,
  getClueById,
  getMissionById,
} from "../features/echo/services/scenario.service";
import { GUEST_ACCESS_POLICY } from "../lib/auth/session";
import { classifyDatabaseError, getDb, type AppDatabase } from "../lib/db";
import {
  assertMissionAvailableTx,
  assertTrustedPlayerMutationTx,
  DomainMutationError,
  recalculatePlayerScoresAndAchievementsTx,
} from "../lib/db/game-mutations";
import { isValidUuid } from "../lib/db/profile-repository";
import {
  discoveredClues,
  playerAchievements,
  playerMissionProgress,
  puzzleCompletions,
  type DiscoveredClueRecord,
  type PlayerMissionProgressRecord,
} from "../lib/db/schema";
import { buildPlayerAchievementCatalogView } from "../lib/scoring/achievements";
import { getServerPuzzlesByMission } from "../lib/scoring/puzzle-registry";
import {
  calculateMissionScoreBreakdown,
  CLUE_DISCOVERY_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../lib/scoring/scoring.service";
import type { MissionProgressStatus } from "../types/database";
import type {
  DiscoveredClue,
  EchoClue,
  InvestigationProgress,
} from "../types/investigation";
import type {
  MissionScoreBreakdown,
  PlayerAchievementItem,
} from "../types/progression";
import {
  isMissionAccessibleForPlayer,
  MISSION_ORDER,
  resolveMission,
  type MissionAccessOptions,
  type MissionServiceResult,
} from "./mission.service";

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

function toUtcIso(value: string): string {
  const parsed = Date.parse(value);
  return Number.isNaN(parsed) ? value : new Date(parsed).toISOString();
}

function recordToDiscoveredClue(
  row: DiscoveredClueRecord
): DiscoveredClue | null {
  const clue = getClueById(row.clueId);
  if (!clue || clue.missionId !== row.missionId) return null;
  return {
    clueId: clue.id,
    missionId: clue.missionId,
    sourceType: clue.sourceType,
    sourceId: clue.sourceId,
    title: clue.title,
    description: clue.description,
    evidence: clue.evidence,
    discoveredAt: toUtcIso(row.discoveredAt),
  };
}

function buildInvestigationProgressForMission(
  missionId: string,
  rows: readonly DiscoveredClueRecord[]
): InvestigationProgress {
  const mission = getMissionById(missionId);
  const totalClues = mission?.clues.length ?? 0;
  const discoveredCluesList: DiscoveredClue[] = [];
  const seen = new Set<string>();

  for (const row of rows) {
    if (row.missionId !== missionId || seen.has(row.clueId)) continue;
    const mapped = recordToDiscoveredClue(row);
    if (!mapped) continue;
    seen.add(row.clueId);
    discoveredCluesList.push(mapped);
  }

  const discoveredClueIds = discoveredCluesList.map((c) => c.clueId);
  const discoveredCount = discoveredClueIds.length;
  const remainingCount = Math.max(0, totalClues - discoveredCount);
  const completionPercentage =
    totalClues === 0 ? 0 : Math.round((discoveredCount / totalClues) * 100);

  return {
    missionId,
    discoveredClueIds,
    discoveredClues: discoveredCluesList,
    totalClues,
    discoveredCount,
    remainingCount,
    completionPercentage,
  };
}


export async function getPlayerProgressOverview(
  userId: string,
  filterMissionId?: string,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<PlayerProgressOverview> {
  if (!isValidUuid(userId)) {
    throw new Error("Invalid authenticated user identifier.");
  }

  let missionRows: PlayerMissionProgressRecord[];
  let clueRows: DiscoveredClueRecord[];
  let puzzleRows: Array<typeof puzzleCompletions.$inferSelect>;
  let achievementRows: Array<typeof playerAchievements.$inferSelect>;

  try {
    [missionRows, clueRows, puzzleRows, achievementRows] = await Promise.all([
      db
        .select()
        .from(playerMissionProgress)
        .where(eq(playerMissionProgress.userId, userId)),
      db
        .select()
        .from(discoveredClues)
        .where(eq(discoveredClues.userId, userId)),
      db
        .select()
        .from(puzzleCompletions)
        .where(eq(puzzleCompletions.userId, userId)),
      db
        .select()
        .from(playerAchievements)
        .where(eq(playerAchievements.userId, userId)),
    ]);
  } catch (err) {
    const classified = classifyDatabaseError(err);
    throw new Error(`Failed to load player progress (${classified.code}).`);
  }

  const progressMap = new Map(missionRows.map((r) => [r.missionId, r]));
  const allPlatformMissions = getAllMissions();
  const missionsToInclude = filterMissionId
    ? allPlatformMissions.filter((m) => m.id === filterMissionId)
    : allPlatformMissions;

  const missions = missionsToInclude.map((mission) => {
    const access = isMissionAccessibleForPlayer(
      mission.id,
      userId,
      progressMap,
      options
    );
    const row = progressMap.get(mission.id);
    const seenPuzzleIds = new Set<string>();
    const missionPuzzleRows = puzzleRows.filter((p) => {
      if (p.missionId !== mission.id || seenPuzzleIds.has(p.puzzleId)) {
        return false;
      }
      seenPuzzleIds.add(p.puzzleId);
      return true;
    });
    const solvedPuzzleIds = missionPuzzleRows.map((p) => p.puzzleId);
    const puzzlePointsAwarded = missionPuzzleRows.reduce(
      (sum, p) => sum + p.pointsAwarded,
      0
    );
    const investigation = buildInvestigationProgressForMission(
      mission.id,
      clueRows
    );
    const scoreBreakdown = calculateMissionScoreBreakdown({
      discoveredCluesCount: investigation.discoveredCount,
      puzzlePointsAwarded,
      completionRewarded: Boolean(row?.completionRewarded),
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
      completedAt: row?.completedAt ? toUtcIso(row.completedAt) : null,
      investigation,
      solvedPuzzleIds,
      totalPuzzlesCount: getServerPuzzlesByMission(mission.id).length,
    };
  });

  const totalScore = missionRows.reduce((sum, r) => sum + r.score, 0);
  const completedMissionsCount = missionRows.filter(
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
  const uniqueValidCluesCount = allPlatformMissions.reduce(
    (sum, m) => sum + buildInvestigationProgressForMission(m.id, clueRows).discoveredCount,
    0
  );
  const uniqueSolvedPuzzlesCount = new Set(
    puzzleRows
      .filter((p) => allPlatformMissions.some((m) => m.id === p.missionId))
      .map((p) => p.puzzleId)
  ).size;

  const totalUnits = totalCluesCount + totalPuzzlesCount;
  const completedUnits = uniqueValidCluesCount + uniqueSolvedPuzzlesCount;
  const overallCompletionPercentage =
    totalUnits === 0
      ? 0
      : Math.min(100, Math.round((completedUnits / totalUnits) * 100));

  const seenAchievements = new Set<string>();
  const mappedAchievements: Array<{
    code: string;
    missionId: string | null;
    unlockedAt: string;
  }> = [];
  for (const a of achievementRows) {
    if (seenAchievements.has(a.achievementCode)) continue;
    seenAchievements.add(a.achievementCode);
    mappedAchievements.push({
      code: a.achievementCode,
      missionId: a.missionId,
      unlockedAt: toUtcIso(a.unlockedAt),
    });
  }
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
      discoveredCluesCount: uniqueValidCluesCount,
      totalCluesCount,
      completedMissionsCount,
      totalMissionsCount: allPlatformMissions.length,
      solvedPuzzlesCount: uniqueSolvedPuzzlesCount,
      totalPuzzlesCount,
      achievementsCount: mappedAchievements.length,
      totalAchievementsCount: achievementCatalog.length,
      overallCompletionPercentage,
    },
    missions,
    achievements: mappedAchievements,
    achievementCatalog,
  };
}

export async function recordClueDiscoveryForPlayer(
  userId: string,
  input: {
    missionId: string;
    sourceType: EchoClue["sourceType"];
    sourceId: string;
    clueId: string;
  },
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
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
  if (options?.isGuest) {
    return {
      ok: false,
      code: "GUEST_FORBIDDEN",
      message: "Guest accounts cannot persist clue discoveries.",
      status: 403,
    };
  }

  const mission = getMissionById(input.missionId);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${input.missionId}" was not found.`,
      status: 404,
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

  try {
    const txResult = await db.transaction(async (tx) => {
      const profile = await assertTrustedPlayerMutationTx(tx, userId);
      const missionRow = await assertMissionAvailableTx(tx, userId, mission.id);
      const nowIso = new Date().toISOString();

      const insertedRows = await tx
        .insert(discoveredClues)
        .values({
          userId,
          missionId: mission.id,
          clueId: clue.id,
          sourceType: clue.sourceType,
          sourceId: clue.sourceId,
          discoveredAt: nowIso,
        })
        .onConflictDoNothing({
          target: [
            discoveredClues.userId,
            discoveredClues.missionId,
            discoveredClues.clueId,
          ],
        })
        .returning({ discoveredAt: discoveredClues.discoveredAt });

      let discoveryStatus: "newly_collected" | "already_discovered";
      let discoveredAt: string;
      let totalScore: number;
      let newlyUnlockedAchievements: PlayerAchievementItem[] = [];

      if (insertedRows.length === 0) {
        discoveryStatus = "already_discovered";
        const [existingRow] = await tx
          .select({ discoveredAt: discoveredClues.discoveredAt })
          .from(discoveredClues)
          .where(
            and(
              eq(discoveredClues.userId, userId),
              eq(discoveredClues.missionId, mission.id),
              eq(discoveredClues.clueId, clue.id)
            )
          )
          .limit(1);
        discoveredAt = existingRow?.discoveredAt
          ? toUtcIso(existingRow.discoveredAt)
          : nowIso;
        totalScore = profile.totalScore;
      } else {
        discoveryStatus = "newly_collected";
        discoveredAt = toUtcIso(insertedRows[0]!.discoveredAt);

        if (missionRow.status === "unlocked") {
          await tx
            .update(playerMissionProgress)
            .set({
              status: "in_progress",
              startedAt: missionRow.startedAt ?? nowIso,
              updatedAt: nowIso,
            })
            .where(
              and(
                eq(playerMissionProgress.userId, userId),
                eq(playerMissionProgress.missionId, mission.id)
              )
            );
        }

        const recalculated = await recalculatePlayerScoresAndAchievementsTx(tx, {
          userId,
          missionId: mission.id,
          totalMissionClues: mission.clues.length,
          cluePoints: CLUE_DISCOVERY_POINTS,
          completionBonus: MISSION_COMPLETION_BONUS,
        });
        totalScore = recalculated.totalScore;
        newlyUnlockedAchievements = recalculated.newlyUnlockedAchievements;
      }

      const missionClueRows = await tx
        .select()
        .from(discoveredClues)
        .where(
          and(
            eq(discoveredClues.userId, userId),
            eq(discoveredClues.missionId, mission.id)
          )
        );

      return {
        status: discoveryStatus,
        discoveredAt,
        totalScore,
        progress: buildInvestigationProgressForMission(
          mission.id,
          missionClueRows
        ),
        newlyUnlockedAchievements,
      };
    });

    return {
      ok: true,
      data: {
        status: txResult.status,
        message:
          txResult.status === "already_discovered"
            ? "You have already collected this clue."
            : `Evidence collected: ${clue.title}`,
        clue: {
          clueId: clue.id,
          missionId: clue.missionId,
          sourceType: clue.sourceType,
          sourceId: clue.sourceId,
          title: clue.title,
          description: clue.description,
          evidence: clue.evidence,
          discoveredAt: txResult.discoveredAt,
        },
        progress: txResult.progress,
        totalScore: txResult.totalScore,
        newlyUnlockedAchievements: txResult.newlyUnlockedAchievements,
      },
    };
  } catch (err) {
    if (err instanceof DomainMutationError) {
      return {
        ok: false,
        code: err.code,
        message: err.message,
        status: err.status,
      };
    }
    return {
      ok: false,
      code: "CLUE_PERSIST_FAILED",
      message: "Failed to persist clue discovery.",
      status: 500,
    };
  }
}

export async function reconcileLocalCluesForPlayer(
  userId: string,
  input: { missionId: string; clueIds: string[] },
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<
  MissionServiceResult<{
    syncedCount: number;
    rejectedCount: number;
    progress: InvestigationProgress;
    totalScore: number;
  }>
> {
  if (options?.isGuest) {
    return {
      ok: false,
      code: "GUEST_FORBIDDEN",
      message: "Guest accounts cannot persist progress.",
      status: 403,
    };
  }

  const mission = getMissionById(input.missionId);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${input.missionId}" was not found.`,
      status: 404,
    };
  }

  if (!GUEST_ACCESS_POLICY.allowedMissionIds.includes(mission.id)) {
    return {
      ok: false,
      code: "SYNC_NOT_ALLOWED",
      message:
        "Local clue reconciliation is only permitted for guest-accessible missions.",
      status: 403,
    };
  }

  const missionClueMap = new Map(mission.clues.map((c) => [c.id, c]));
  const uniqueIds = [...new Set(input.clueIds)];

  const validClues: EchoClue[] = [];
  let rejectedCount = 0;
  for (const clueId of uniqueIds) {
    const clue = missionClueMap.get(clueId);
    if (!clue) {
      rejectedCount++;
    } else {
      validClues.push(clue);
    }
  }

  try {
    const result = await db.transaction(async (tx) => {
      const profile = await assertTrustedPlayerMutationTx(tx, userId);
      const missionRow = await assertMissionAvailableTx(tx, userId, mission.id);
      const nowIso = new Date().toISOString();

      let syncedCount = 0;
      if (validClues.length > 0) {
        const inserted = await tx
          .insert(discoveredClues)
          .values(
            validClues.map((clue) => ({
              userId,
              missionId: mission.id,
              clueId: clue.id,
              sourceType: clue.sourceType,
              sourceId: clue.sourceId,
              discoveredAt: nowIso,
            }))
          )
          .onConflictDoNothing({
            target: [
              discoveredClues.userId,
              discoveredClues.missionId,
              discoveredClues.clueId,
            ],
          })
          .returning({ id: discoveredClues.id });
        syncedCount = inserted.length;
      }

      let totalScore = profile.totalScore;
      if (syncedCount > 0) {
        if (missionRow.status === "unlocked") {
          await tx
            .update(playerMissionProgress)
            .set({
              status: "in_progress",
              startedAt: missionRow.startedAt ?? nowIso,
              updatedAt: nowIso,
            })
            .where(
              and(
                eq(playerMissionProgress.userId, userId),
                eq(playerMissionProgress.missionId, mission.id)
              )
            );
        }

        const recalculated = await recalculatePlayerScoresAndAchievementsTx(tx, {
          userId,
          missionId: mission.id,
          totalMissionClues: mission.clues.length,
          cluePoints: CLUE_DISCOVERY_POINTS,
          completionBonus: MISSION_COMPLETION_BONUS,
        });
        totalScore = recalculated.totalScore;
      }

      const clueRows = await tx
        .select()
        .from(discoveredClues)
        .where(
          and(
            eq(discoveredClues.userId, userId),
            eq(discoveredClues.missionId, mission.id)
          )
        );

      return {
        syncedCount,
        rejectedCount,
        progress: buildInvestigationProgressForMission(mission.id, clueRows),
        totalScore,
      };
    });

    return { ok: true, data: result };
  } catch (err) {
    if (err instanceof DomainMutationError) {
      return {
        ok: false,
        code: err.code,
        message: err.message,
        status: err.status,
      };
    }
    return {
      ok: false,
      code: "SYNC_FAILED",
      message: "Failed to reconcile local clues.",
      status: 500,
    };
  }
}

export async function completeMissionForPlayer(
  userId: string,
  idOrSlug: string,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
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
  if (options?.isGuest) {
    return {
      ok: false,
      code: "GUEST_FORBIDDEN",
      message: "Guest accounts cannot complete missions or earn rewards.",
      status: 403,
    };
  }

  const mission = resolveMission(idOrSlug);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${idOrSlug}" was not found.`,
      status: 404,
    };
  }

  const missionPuzzles = getServerPuzzlesByMission(mission.id);
  const requiredPuzzleIds = missionPuzzles.map((p) => p.id);
  const idx = MISSION_ORDER.indexOf(
    mission.id as (typeof MISSION_ORDER)[number]
  );
  const nextMissionId =
    idx >= 0 && idx + 1 < MISSION_ORDER.length ? MISSION_ORDER[idx + 1] : null;

  try {
    const txResult = await db.transaction(async (tx) => {
      const profile = await assertTrustedPlayerMutationTx(tx, userId);
      const existingRow = await assertMissionAvailableTx(tx, userId, mission.id);
      const nowIso = new Date().toISOString();

      if (existingRow.status === "completed" && existingRow.completionRewarded) {
        const [clueCountRow] = await tx
          .select({ count: sql<number>`count(distinct ${discoveredClues.clueId})::integer` })
          .from(discoveredClues)
          .where(
            and(
              eq(discoveredClues.userId, userId),
              eq(discoveredClues.missionId, mission.id)
            )
          );
        const [puzzleSumRow] = await tx
          .select({
            points: sql<number>`coalesce(sum(${puzzleCompletions.pointsAwarded}), 0)::integer`,
          })
          .from(puzzleCompletions)
          .where(
            and(
              eq(puzzleCompletions.userId, userId),
              eq(puzzleCompletions.missionId, mission.id)
            )
          );
        return {
          missionId: mission.id,
          alreadyCompleted: true,
          bonusAwarded: 0,
          missionScore: existingRow.score,
          totalScore: profile.totalScore,
          unlockedNextMissionId: null,
          scoreBreakdown: calculateMissionScoreBreakdown({
            discoveredCluesCount: Number(clueCountRow?.count ?? 0),
            puzzlePointsAwarded: Number(puzzleSumRow?.points ?? 0),
            completionRewarded: true,
          }),
          newlyUnlockedAchievements: [],
        };
      }

      const [discoveredRow] = await tx
        .select({ count: sql<number>`count(*)::integer` })
        .from(discoveredClues)
        .where(
          and(
            eq(discoveredClues.userId, userId),
            eq(discoveredClues.missionId, mission.id)
          )
        );
      const discoveredCount = Number(discoveredRow?.count ?? 0);

      if (discoveredCount < mission.clues.length) {
        throw new DomainMutationError(
          "INVESTIGATION_INCOMPLETE",
          `Collect all ${mission.clues.length} clues before completing ${mission.title}.`,
          409
        );
      }

      if (requiredPuzzleIds.length > 0) {
        const [solvedRow] = await tx
          .select({
            count: sql<number>`count(distinct ${puzzleCompletions.puzzleId})::integer`,
          })
          .from(puzzleCompletions)
          .where(
            and(
              eq(puzzleCompletions.userId, userId),
              eq(puzzleCompletions.missionId, mission.id),
              inArray(puzzleCompletions.puzzleId, requiredPuzzleIds)
            )
          );
        const solvedCount = Number(solvedRow?.count ?? 0);
        if (solvedCount < requiredPuzzleIds.length) {
          throw new DomainMutationError(
            "PUZZLES_INCOMPLETE",
            `Solve all mission puzzles before completing ${mission.title}.`,
            409
          );
        }
      }

      await tx
        .update(playerMissionProgress)
        .set({
          status: "completed",
          completedAt: existingRow.completedAt ?? nowIso,
          completionRewarded: true,
          updatedAt: nowIso,
        })
        .where(
          and(
            eq(playerMissionProgress.userId, userId),
            eq(playerMissionProgress.missionId, mission.id)
          )
        );

      let unlockedNextMissionId: string | null = null;
      if (nextMissionId) {
        const unlockedRows = await tx
          .insert(playerMissionProgress)
          .values({
            userId,
            missionId: nextMissionId,
            status: "unlocked",
          })
          .onConflictDoUpdate({
            target: [
              playerMissionProgress.userId,
              playerMissionProgress.missionId,
            ],
            set: {
              status: "unlocked",
              updatedAt: nowIso,
            },
            setWhere: eq(playerMissionProgress.status, "locked"),
          })
          .returning({ missionId: playerMissionProgress.missionId });

        unlockedNextMissionId = unlockedRows[0]?.missionId ?? null;
      }

      const scores = await recalculatePlayerScoresAndAchievementsTx(tx, {
        userId,
        missionId: mission.id,
        totalMissionClues: mission.clues.length,
        cluePoints: CLUE_DISCOVERY_POINTS,
        completionBonus: MISSION_COMPLETION_BONUS,
      });

      return {
        missionId: mission.id,
        alreadyCompleted: false,
        bonusAwarded: MISSION_COMPLETION_BONUS,
        missionScore: scores.missionScore,
        totalScore: scores.totalScore,
        unlockedNextMissionId,
        scoreBreakdown: scores.scoreBreakdown,
        newlyUnlockedAchievements: scores.newlyUnlockedAchievements,
      };
    });

    return { ok: true, data: txResult };
  } catch (err) {
    if (err instanceof DomainMutationError) {
      return {
        ok: false,
        code: err.code,
        message: err.message,
        status: err.status,
      };
    }
    return {
      ok: false,
      code: "MISSION_COMPLETE_FAILED",
      message: "Failed to complete mission.",
      status: 500,
    };
  }
}
