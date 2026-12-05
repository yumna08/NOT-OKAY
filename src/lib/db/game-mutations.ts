import { and, eq, sql } from "drizzle-orm";
import { evaluateAchievementsForMission } from "../scoring/scoring.service";
import { classifyDatabaseError, type AppDatabase } from "./index";
import { isValidUuid } from "./profile-repository";
import {
  discoveredClues,
  playerAchievements,
  playerMissionProgress,
  playerProfiles,
  puzzleCompletions,
  type PlayerMissionProgressRecord,
  type PlayerProfileRecord,
} from "./schema";

export type NeonTx = Parameters<AppDatabase["transaction"]>[0] extends (
  tx: infer Tx
) => unknown
  ? Tx
  : never;

export class DomainMutationError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status: number) {
    super(message);
    this.name = "DomainMutationError";
    this.code = code;
    this.status = status;
  }
}

/**
 * Verifies the user identifier inside a serialized row-locked Neon transaction,
 * blocking unknown profiles and guest accounts from mutating player state.
 */
export async function assertTrustedPlayerMutationTx(
  tx: NeonTx,
  userId: string
): Promise<PlayerProfileRecord> {
  if (!isValidUuid(userId)) {
    throw new DomainMutationError(
      "INVALID_USER_ID",
      "Invalid authenticated user identifier.",
      400
    );
  }

  let profile: PlayerProfileRecord | undefined;
  try {
    const rows = await tx
      .select()
      .from(playerProfiles)
      .where(eq(playerProfiles.id, userId))
      .for("update")
      .limit(1);
    profile = rows[0];
  } catch (err) {
    const classified = classifyDatabaseError(err);
    throw new DomainMutationError(
      "PROFILE_LOCK_FAILED",
      `Unable to verify player profile (${classified.code}).`,
      500
    );
  }

  if (!profile) {
    throw new DomainMutationError(
      "PLAYER_PROFILE_NOT_FOUND",
      "Authenticated player profile does not exist.",
      404
    );
  }

  if (profile.isGuest) {
    throw new DomainMutationError(
      "GUEST_FORBIDDEN",
      "Guest accounts cannot persist progress or modify registered-player records.",
      403
    );
  }

  return profile;
}

/**
 * Verifies the requested mission is unlocked/available for the player inside the
 * active database transaction.
 */
export async function assertMissionAvailableTx(
  tx: NeonTx,
  userId: string,
  missionId: string
): Promise<PlayerMissionProgressRecord> {
  const rows = await tx
    .select()
    .from(playerMissionProgress)
    .where(
      and(
        eq(playerMissionProgress.userId, userId),
        eq(playerMissionProgress.missionId, missionId)
      )
    )
    .limit(1);

  const row = rows[0];
  if (!row) {
    if (missionId !== "mission-01") {
      throw new DomainMutationError(
        "MISSION_LOCKED",
        "This mission is locked.",
        403
      );
    }
    throw new DomainMutationError(
      "MISSION_NOT_AVAILABLE",
      "This mission is not available for this player.",
      403
    );
  }

  if (row.status === "locked") {
    throw new DomainMutationError(
      "MISSION_LOCKED",
      "This mission is locked.",
      403
    );
  }

  return row;
}

/**
 * Authoritatively recalculates mission score, total profile score, and
 * milestone achievements inside the active transaction from verified DB rows.
 */
export async function recalculatePlayerScoresAndAchievementsTx(
  tx: NeonTx,
  params: {
    userId: string;
    missionId: string;
    totalMissionClues: number;
    cluePoints: number;
    completionBonus: number;
  }
): Promise<{ missionScore: number; totalScore: number }> {
  const [clueCountRow] = await tx
    .select({ count: sql<number>`count(*)::integer` })
    .from(discoveredClues)
    .where(
      and(
        eq(discoveredClues.userId, params.userId),
        eq(discoveredClues.missionId, params.missionId)
      )
    );

  const [puzzleSumRow] = await tx
    .select({
      points: sql<number>`coalesce(sum(${puzzleCompletions.pointsAwarded}), 0)::integer`,
    })
    .from(puzzleCompletions)
    .where(
      and(
        eq(puzzleCompletions.userId, params.userId),
        eq(puzzleCompletions.missionId, params.missionId)
      )
    );

  const [missionProgress] = await tx
    .select({
      status: playerMissionProgress.status,
      completionRewarded: playerMissionProgress.completionRewarded,
    })
    .from(playerMissionProgress)
    .where(
      and(
        eq(playerMissionProgress.userId, params.userId),
        eq(playerMissionProgress.missionId, params.missionId)
      )
    )
    .limit(1);

  const clueCount = Math.max(0, Number(clueCountRow?.count ?? 0));
  const puzzlePoints = Math.max(0, Number(puzzleSumRow?.points ?? 0));
  const completionRewarded = Boolean(missionProgress?.completionRewarded);
  const missionScore =
    clueCount * params.cluePoints +
    puzzlePoints +
    (completionRewarded ? params.completionBonus : 0);

  if (missionProgress) {
    await tx
      .update(playerMissionProgress)
      .set({
        score: missionScore,
        updatedAt: new Date().toISOString(),
      })
      .where(
        and(
          eq(playerMissionProgress.userId, params.userId),
          eq(playerMissionProgress.missionId, params.missionId)
        )
      );
  }

  const [completedCountRow] = await tx
    .select({ count: sql<number>`count(*)::integer` })
    .from(playerMissionProgress)
    .where(
      and(
        eq(playerMissionProgress.userId, params.userId),
        eq(playerMissionProgress.status, "completed")
      )
    );
  const completedMissionsCount = Number(completedCountRow?.count ?? 0);

  const earnedCodes = evaluateAchievementsForMission({
    missionId: params.missionId,
    discoveredCluesCount: clueCount,
    totalMissionClues: params.totalMissionClues,
    missionCompleted: missionProgress?.status === "completed",
    completedMissionsCount,
  });

  if (earnedCodes.length > 0) {
    await tx
      .insert(playerAchievements)
      .values(
        earnedCodes.map((code) => ({
          userId: params.userId,
          achievementCode: code,
          missionId: code === "ctrl_her_graduate" ? null : params.missionId,
        }))
      )
      .onConflictDoNothing({
        target: [
          playerAchievements.userId,
          playerAchievements.achievementCode,
        ],
      });
  }

  const [totalScoreRow] = await tx
    .select({
      total: sql<number>`coalesce(sum(${playerMissionProgress.score}), 0)::integer`,
    })
    .from(playerMissionProgress)
    .where(eq(playerMissionProgress.userId, params.userId));

  const totalScore = Math.max(0, Number(totalScoreRow?.total ?? 0));

  await tx
    .update(playerProfiles)
    .set({
      totalScore,
      updatedAt: new Date().toISOString(),
    })
    .where(eq(playerProfiles.id, params.userId));

  return { missionScore, totalScore };
}
