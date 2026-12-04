import type { EchoClue, PublicClueLead } from "../../../types/investigation";
import { ECHO_MISSIONS } from "../data";
import type {
  EchoMission,
  MissionNavSummary,
  PublicEchoMission,
  SimulatedConversation,
  SimulatedNotification,
  SimulatedPost,
  SimulatedProfile,
} from "../types/echo.types";
import { assertValidScenarioDataset } from "../validation/scenario.validation";

assertValidScenarioDataset(ECHO_MISSIONS);

const missionById = new Map<string, EchoMission>(
  ECHO_MISSIONS.map((mission) => [mission.id, mission])
);

const missionBySlug = new Map<string, EchoMission>(
  ECHO_MISSIONS.map((mission) => [mission.slug, mission])
);

const clueById = new Map<string, EchoClue>();
const cluesBySourceKey = new Map<string, EchoClue[]>();

function buildSourceKey(
  sourceType: EchoClue["sourceType"],
  sourceId: string
): string {
  return `${sourceType}:${sourceId}`;
}

for (const mission of ECHO_MISSIONS) {
  for (const clue of mission.clues) {
    clueById.set(clue.id, clue);
    const key = buildSourceKey(clue.sourceType, clue.sourceId);
    const existing = cluesBySourceKey.get(key) ?? [];
    existing.push(clue);
    cluesBySourceKey.set(key, existing);
  }
}

export function getAllMissions(): readonly EchoMission[] {
  return ECHO_MISSIONS;
}

export function getMissionById(missionId: string): EchoMission | null {
  if (!missionId) return null;
  return missionById.get(missionId) ?? null;
}

export function getMissionBySlug(slug: string): EchoMission | null {
  if (!slug) return null;
  return missionBySlug.get(slug) ?? null;
}

export function getProfilesByMission(
  missionId: string
): readonly SimulatedProfile[] {
  return getMissionById(missionId)?.profiles ?? [];
}

export function getProfileById(
  missionId: string,
  profileId: string
): SimulatedProfile | null {
  if (!missionId || !profileId) return null;
  return (
    getProfilesByMission(missionId).find(
      (profile) => profile.id === profileId
    ) ?? null
  );
}

export function getPostsByMission(
  missionId: string
): readonly SimulatedPost[] {
  return getMissionById(missionId)?.posts ?? [];
}

export function getConversationsByMission(
  missionId: string
): readonly SimulatedConversation[] {
  return getMissionById(missionId)?.conversations ?? [];
}

export function getNotificationsByMission(
  missionId: string
): readonly SimulatedNotification[] {
  return getMissionById(missionId)?.notifications ?? [];
}

export function getCluesByMission(missionId: string): readonly EchoClue[] {
  return getMissionById(missionId)?.clues ?? [];
}

export function getClueById(clueId: string): EchoClue | null {
  if (!clueId) return null;
  return clueById.get(clueId) ?? null;
}

export function getCluesBySource(
  sourceType: EchoClue["sourceType"],
  sourceId: string
): readonly EchoClue[] {
  if (!sourceId) return [];
  return cluesBySourceKey.get(buildSourceKey(sourceType, sourceId)) ?? [];
}

/**
 * Strips private clue descriptions and evidence before passing mission data
 * across Server-to-Client Component boundaries.
 */
export function toPublicMission(mission: EchoMission): PublicEchoMission {
  const { clues, ...rest } = mission;
  const clueLeads: PublicClueLead[] = clues.map(
    ({ id, missionId, sourceType, sourceId, title }) => ({
      id,
      missionId,
      sourceType,
      sourceId,
      title,
    })
  );
  return {
    ...rest,
    clueLeads,
  };
}

export function getPublicMissionSummaries(): readonly MissionNavSummary[] {
  return ECHO_MISSIONS.map(({ id, title, slug }) => ({
    id,
    title,
    slug,
  }));
}
