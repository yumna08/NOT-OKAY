import { and, asc, eq } from "drizzle-orm";
import {
  getAllMissions,
  getMissionById,
  getMissionBySlug,
  toPublicMission,
} from "../features/echo/services/scenario.service";
import type { EchoMission, PublicEchoMission } from "../features/echo/types/echo.types";
import { GUEST_ACCESS_POLICY } from "../lib/auth/session";
import { classifyDatabaseError, getDb, type AppDatabase } from "../lib/db";
import {
  assertTrustedPlayerMutationTx,
  DomainMutationError,
} from "../lib/db/game-mutations";
import { isValidUuid } from "../lib/db/profile-repository";
import {
  missions as missionsTable,
  playerMissionProgress,
  type PlayerMissionProgressRecord,
} from "../lib/db/schema";
import { getServerPuzzlesByMission } from "../lib/scoring/puzzle-registry";
import type { MissionProgressStatus } from "../types/database";

export const MISSION_ORDER = ["mission-01", "mission-02", "mission-03"] as const;

const PREREQUISITE_MISSION: Record<string, string | null> = {
  "mission-01": null,
  "mission-02": "mission-01",
  "mission-03": "mission-02",
};

export interface MissionOverviewItem {
  id: string;
  slug: string;
  title: string;
  description: string;
  difficulty: EchoMission["difficulty"];
  estimatedDuration: string;
  totalClues: number;
  status: MissionProgressStatus;
  accessible: boolean;
  score: number;
  unlockRequirement: string | null;
  puzzleIds: string[];
}

export interface MissionDetailPayload extends MissionOverviewItem {
  story: string;
  educationalObjective: string;
  contentWarning?: string;
  investigationObjectives: string[];
}

export interface MissionAccessOptions {
  isGuest?: boolean;
}

export type MissionServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; status: number };

export function resolveMission(idOrSlug: string): EchoMission | null {
  if (!idOrSlug) return null;
  return getMissionById(idOrSlug) ?? getMissionBySlug(idOrSlug);
}

/**
 * Loads mission progress rows for an authenticated player from Neon PostgreSQL.
 */
export async function getMissionAccessMap(
  userId: string | null,
  db: AppDatabase = getDb()
): Promise<Map<string, PlayerMissionProgressRecord>> {
  if (!userId || !isValidUuid(userId)) return new Map();

  try {
    const rows = await db
      .select()
      .from(playerMissionProgress)
      .where(eq(playerMissionProgress.userId, userId));

    return new Map(rows.map((r) => [r.missionId, r]));
  } catch (err) {
    const classified = classifyDatabaseError(err);
    throw new Error(`Failed to load mission access (${classified.code}).`);
  }
}

export function isMissionAccessibleForPlayer(
  missionId: string,
  userId: string | null,
  progressMap: ReadonlyMap<string, PlayerMissionProgressRecord>,
  options?: MissionAccessOptions
): {
  accessible: boolean;
  status: MissionProgressStatus;
  unlockRequirement: string | null;
} {
  if (!getMissionById(missionId)) {
    return {
      accessible: false,
      status: "locked",
      unlockRequirement: "Mission not found.",
    };
  }

  if (!userId || options?.isGuest) {
    const allowedForGuest =
      GUEST_ACCESS_POLICY.allowedMissionIds.includes(missionId);
    return {
      accessible: allowedForGuest,
      status: allowedForGuest ? "unlocked" : "locked",
      unlockRequirement: allowedForGuest
        ? null
        : "Sign in with a registered account and complete the previous mission to unlock.",
    };
  }

  const existing = progressMap.get(missionId);
  const prereqId = PREREQUISITE_MISSION[missionId] ?? null;

  if (existing) {
    if (existing.status === "locked") {
      const prereqMission = prereqId ? getMissionById(prereqId) : null;
      return {
        accessible: false,
        status: "locked",
        unlockRequirement: prereqId
          ? `Complete ${prereqMission?.title ?? prereqId} to unlock.`
          : "This mission is currently locked.",
      };
    }

    return {
      accessible: true,
      status: existing.status as MissionProgressStatus,
      unlockRequirement: null,
    };
  }

  if (!prereqId) {
    return {
      accessible: true,
      status: "unlocked",
      unlockRequirement: null,
    };
  }

  const prereqProgress = progressMap.get(prereqId);
  if (prereqProgress?.status === "completed") {
    return {
      accessible: true,
      status: "unlocked",
      unlockRequirement: null,
    };
  }

  const prereqMission = getMissionById(prereqId);
  return {
    accessible: false,
    status: "locked",
    unlockRequirement: `Complete ${prereqMission?.title ?? prereqId} to unlock.`,
  };
}

/**
 * Resolves ordered mission definitions combining Neon `missions` catalog rows
 * (preserving sort order and relational existence) with static narrative data.
 */
async function loadOrderedMissions(db: AppDatabase): Promise<EchoMission[]> {
  try {
    const catalogRows = await db
      .select({ id: missionsTable.id })
      .from(missionsTable)
      .orderBy(asc(missionsTable.sortOrder));

    if (catalogRows.length > 0) {
      const mapped = catalogRows
        .map((row) => getMissionById(row.id))
        .filter((m): m is EchoMission => Boolean(m));
      if (mapped.length > 0) {
        return mapped;
      }
    }
  } catch (err) {
    const classified = classifyDatabaseError(err);
    throw new Error(`Failed to load mission catalog (${classified.code}).`);
  }

  return [...getAllMissions()];
}

export async function listMissionsForPlayer(
  userId: string | null,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<MissionOverviewItem[]> {
  const [orderedMissions, progressMap] = await Promise.all([
    loadOrderedMissions(db),
    !userId || options?.isGuest
      ? Promise.resolve(new Map<string, PlayerMissionProgressRecord>())
      : getMissionAccessMap(userId, db),
  ]);

  return orderedMissions.map((mission) => {
    const access = isMissionAccessibleForPlayer(
      mission.id,
      userId,
      progressMap,
      options
    );
    const row = options?.isGuest ? undefined : progressMap.get(mission.id);
    return {
      id: mission.id,
      slug: mission.slug,
      title: mission.title,
      description: mission.description,
      difficulty: mission.difficulty,
      estimatedDuration: mission.estimatedDuration,
      totalClues: mission.clues.length,
      status: access.status,
      accessible: access.accessible,
      score: row?.score ?? 0,
      unlockRequirement: access.unlockRequirement,
      puzzleIds: getServerPuzzlesByMission(mission.id).map((p) => p.id),
    };
  });
}

export async function getMissionDetailForPlayer(
  idOrSlug: string,
  userId: string | null,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<MissionServiceResult<MissionDetailPayload>> {
  const mission = resolveMission(idOrSlug);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${idOrSlug}" was not found.`,
      status: 404,
    };
  }

  const progressMap =
    !userId || options?.isGuest
      ? new Map<string, PlayerMissionProgressRecord>()
      : await getMissionAccessMap(userId, db);
  const access = isMissionAccessibleForPlayer(
    mission.id,
    userId,
    progressMap,
    options
  );

  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "This mission is locked.",
      status: 403,
    };
  }

  const row = options?.isGuest ? undefined : progressMap.get(mission.id);
  return {
    ok: true,
    data: {
      id: mission.id,
      slug: mission.slug,
      title: mission.title,
      description: mission.description,
      story: mission.story,
      educationalObjective: mission.educationalObjective,
      ...(mission.contentWarning
        ? { contentWarning: mission.contentWarning }
        : {}),
      difficulty: mission.difficulty,
      estimatedDuration: mission.estimatedDuration,
      investigationObjectives: mission.investigationObjectives,
      totalClues: mission.clues.length,
      status: access.status,
      accessible: true,
      score: row?.score ?? 0,
      unlockRequirement: null,
      puzzleIds: getServerPuzzlesByMission(mission.id).map((p) => p.id),
    },
  };
}

export async function getAuthorizedScenarioForPlayer(
  idOrSlug: string,
  userId: string | null,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<MissionServiceResult<PublicEchoMission>> {
  const mission = resolveMission(idOrSlug);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${idOrSlug}" was not found.`,
      status: 404,
    };
  }

  const progressMap =
    !userId || options?.isGuest
      ? new Map<string, PlayerMissionProgressRecord>()
      : await getMissionAccessMap(userId, db);
  const access = isMissionAccessibleForPlayer(
    mission.id,
    userId,
    progressMap,
    options
  );

  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "This mission is locked.",
      status: 403,
    };
  }

  return {
    ok: true,
    data: toPublicMission(mission),
  };
}

export async function unlockMissionForPlayer(
  idOrSlug: string,
  userId: string,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<
  MissionServiceResult<{
    missionId: string;
    status: MissionProgressStatus;
    alreadyUnlocked: boolean;
  }>
> {
  if (options?.isGuest) {
    return {
      ok: false,
      code: "GUEST_FORBIDDEN",
      message: "Guest accounts cannot unlock additional missions.",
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

  const prereqId = PREREQUISITE_MISSION[mission.id] ?? null;

  try {
    const result = await db.transaction(async (tx) => {
      await assertTrustedPlayerMutationTx(tx, userId);

      const [existing] = await tx
        .select()
        .from(playerMissionProgress)
        .where(
          and(
            eq(playerMissionProgress.userId, userId),
            eq(playerMissionProgress.missionId, mission.id)
          )
        )
        .limit(1);

      if (existing && existing.status !== "locked") {
        return {
          missionId: mission.id,
          status: existing.status as MissionProgressStatus,
          alreadyUnlocked: true,
        };
      }

      if (prereqId) {
        const [prereqRow] = await tx
          .select({ status: playerMissionProgress.status })
          .from(playerMissionProgress)
          .where(
            and(
              eq(playerMissionProgress.userId, userId),
              eq(playerMissionProgress.missionId, prereqId)
            )
          )
          .limit(1);

        if (prereqRow?.status !== "completed") {
          const prereqMission = getMissionById(prereqId);
          throw new DomainMutationError(
            "PREREQUISITE_NOT_MET",
            `Complete ${prereqMission?.title ?? prereqId} before unlocking ${mission.title}.`,
            403
          );
        }
      }

      await tx
        .insert(playerMissionProgress)
        .values({
          userId,
          missionId: mission.id,
          status: "unlocked",
        })
        .onConflictDoUpdate({
          target: [
            playerMissionProgress.userId,
            playerMissionProgress.missionId,
          ],
          set: {
            status: "unlocked",
            updatedAt: new Date().toISOString(),
          },
          setWhere: eq(playerMissionProgress.status, "locked"),
        });

      return {
        missionId: mission.id,
        status: "unlocked" as MissionProgressStatus,
        alreadyUnlocked: false,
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
      code: "UNLOCK_FAILED",
      message: "Unable to unlock mission.",
      status: 500,
    };
  }
}
