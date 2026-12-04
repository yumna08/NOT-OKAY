import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getAllMissions,
  getMissionById,
  getMissionBySlug,
  toPublicMission,
} from "../features/echo/services/scenario.service";
import type { EchoMission, PublicEchoMission } from "../features/echo/types/echo.types";
import { GUEST_ACCESS_POLICY } from "../lib/auth/session";
import { getServerPuzzlesByMission } from "../lib/scoring/puzzle-registry";
import type { Database, MissionProgressStatus } from "../types/database";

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

type MissionProgressRow =
  Database["public"]["Tables"]["player_mission_progress"]["Row"];

export function resolveMission(idOrSlug: string): EchoMission | null {
  if (!idOrSlug) return null;
  return getMissionById(idOrSlug) ?? getMissionBySlug(idOrSlug);
}

export async function getMissionAccessMap(
  supabase: SupabaseClient<Database>,
  userId: string | null
): Promise<Map<string, MissionProgressRow>> {
  if (!userId) return new Map();

  const { data } = await supabase
    .from("player_mission_progress")
    .select("*")
    .eq("user_id", userId);

  const rows = (data ?? []) as MissionProgressRow[];
  return new Map(rows.map((r) => [r.mission_id, r]));
}

export function isMissionAccessibleForPlayer(
  missionId: string,
  userId: string | null,
  progressMap: ReadonlyMap<string, MissionProgressRow>
): { accessible: boolean; status: MissionProgressStatus; unlockRequirement: string | null } {
  if (!userId) {
    const allowedForGuest =
      GUEST_ACCESS_POLICY.allowedMissionIds.includes(missionId);
    return {
      accessible: allowedForGuest,
      status: allowedForGuest ? "unlocked" : "locked",
      unlockRequirement: allowedForGuest
        ? null
        : "Sign in and complete the previous mission to unlock.",
    };
  }

  const existing = progressMap.get(missionId);
  if (existing && existing.status !== "locked") {
    return {
      accessible: true,
      status: existing.status,
      unlockRequirement: null,
    };
  }

  const prereqId = PREREQUISITE_MISSION[missionId] ?? null;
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

export async function listMissionsForPlayer(
  supabase: SupabaseClient<Database>,
  userId: string | null
): Promise<MissionOverviewItem[]> {
  const progressMap = await getMissionAccessMap(supabase, userId);

  return getAllMissions().map((mission) => {
    const access = isMissionAccessibleForPlayer(mission.id, userId, progressMap);
    const row = progressMap.get(mission.id);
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

export type MissionServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; code: string; message: string; status: number };

export async function getMissionDetailForPlayer(
  idOrSlug: string,
  supabase: SupabaseClient<Database>,
  userId: string | null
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

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(mission.id, userId, progressMap);

  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "This mission is locked.",
      status: 403,
    };
  }

  const row = progressMap.get(mission.id);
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
  supabase: SupabaseClient<Database>,
  userId: string | null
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

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(mission.id, userId, progressMap);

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
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<
  MissionServiceResult<{
    missionId: string;
    status: MissionProgressStatus;
    alreadyUnlocked: boolean;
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
  const existing = progressMap.get(mission.id);
  if (existing && existing.status !== "locked") {
    return {
      ok: true,
      data: {
        missionId: mission.id,
        status: existing.status,
        alreadyUnlocked: true,
      },
    };
  }

  const prereqId = PREREQUISITE_MISSION[mission.id] ?? null;
  if (prereqId) {
    const prereqRow = progressMap.get(prereqId);
    if (prereqRow?.status !== "completed") {
      const prereqMission = getMissionById(prereqId);
      return {
        ok: false,
        code: "PREREQUISITE_NOT_MET",
        message: `Complete ${prereqMission?.title ?? prereqId} before unlocking ${mission.title}.`,
        status: 403,
      };
    }
  }

  const { error } = await supabase.from("player_mission_progress").upsert(
    {
      user_id: userId,
      mission_id: mission.id,
      status: "unlocked",
    },
    { onConflict: "user_id,mission_id" }
  );

  if (error) {
    return {
      ok: false,
      code: "UNLOCK_FAILED",
      message: "Unable to unlock mission.",
      status: 500,
    };
  }

  return {
    ok: true,
    data: {
      missionId: mission.id,
      status: "unlocked",
      alreadyUnlocked: false,
    },
  };
}
