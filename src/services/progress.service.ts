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
import { getServerPuzzlesByMission } from "../lib/scoring/puzzle-registry";
import {
  CLUE_DISCOVERY_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../lib/scoring/scoring.service";
import type { MissionProgressStatus } from "../types/database";
import type {
  DiscoveredClue,
  EchoClue,
  InvestigationProgress,
} from "../types/investigation";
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
  stats: {
    discoveredCluesCount: number;
    completedMissionsCount: number;
    solvedPuzzlesCount: number;
    achievementsCount: number;
  };
  missions: Array<{
    missionId: string;
    status: MissionProgressStatus;
    score: number;
    completedAt: string | null;
    investigation: InvestigationProgress;
    solvedPuzzleIds: string[];
  }>;
  achievements: Array<{
    code: string;
    missionId: string | null;
    unlockedAt: string;
  }>;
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
  const missionsToInclude = filterMissionId
    ? getAllMissions().filter((m) => m.id === filterMissionId)
    : getAllMissions();

  const missions = missionsToInclude.map((mission) => {
    const access = isMissionAccessibleForPlayer(
      mission.id,
      userId,
      progressMap,
      options
    );
    const row = progressMap.get(mission.id);
    const solvedPuzzleIds = puzzleRows
      .filter((p) => p.missionId === mission.id)
      .map((p) => p.puzzleId);

    return {
      missionId: mission.id,
      status: access.status,
      score: row?.score ?? 0,
      completedAt: row?.completedAt ? toUtcIso(row.completedAt) : null,
      investigation: buildInvestigationProgressForMission(mission.id, clueRows),
      solvedPuzzleIds,
    };
  });

  const totalScore = missionRows.reduce((sum, r) => sum + r.score, 0);
  const completedMissionsCount = missionRows.filter(
    (r) => r.status === "completed"
  ).length;

  return {
    userId,
    totalScore,
    stats: {
      discoveredCluesCount: clueRows.length,
      completedMissionsCount,
      solvedPuzzlesCount: puzzleRows.length,
      achievementsCount: achievementRows.length,
    },
    missions,
    achievements: achievementRows.map((a) => ({
      code: a.achievementCode,
      missionId: a.missionId,
      unlockedAt: toUtcIso(a.unlockedAt),
    })),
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
        return {
          missionId: mission.id,
          alreadyCompleted: true,
          bonusAwarded: 0,
          missionScore: existingRow.score,
          totalScore: profile.totalScore,
          unlockedNextMissionId: null,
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
