import type {
  DiscoveredClue,
  EchoClue,
  InvestigationProgress,
} from "../../../types/investigation";
import type {
  ClueLeadSummary,
  CollectClueResult,
  InvestigationStorageAdapter,
  SourceInvestigationSummary,
} from "../types/investigation.types";
import {
  getClueById,
  getCluesByMission,
  getCluesBySource,
  getMissionById,
} from "./scenario.service";

export type {
  ClueLeadSummary,
  CollectClueResult,
  InvestigationStorageAdapter,
  SourceInvestigationSummary,
};

interface StoredClueRecord {
  clueId: string;
  discoveredAt: string;
}

interface StoredMissionProgress {
  missionId: string;
  records: StoredClueRecord[];
}

const STORAGE_PREFIX = "echo:investigation:v1:";

export function getMissionStorageKey(missionId: string): string {
  return `${STORAGE_PREFIX}${missionId}`;
}

function getDefaultStorage(): InvestigationStorageAdapter | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function createMemoryStorage(): InvestigationStorageAdapter {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

function createEmptyProgress(missionId: string): InvestigationProgress {
  const totalClues = missionId ? getCluesByMission(missionId).length : 0;
  return {
    missionId,
    discoveredClueIds: [],
    discoveredClues: [],
    totalClues,
    discoveredCount: 0,
    remainingCount: totalClues,
    completionPercentage: 0,
  };
}

function readStoredRecords(
  missionId: string,
  storage: InvestigationStorageAdapter | null
): StoredClueRecord[] {
  if (!missionId || !storage) return [];

  const mission = getMissionById(missionId);
  if (!mission) return [];

  const validClueIds = new Set(mission.clues.map((c) => c.id));
  const raw = storage.getItem(getMissionStorageKey(missionId));
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as Partial<StoredMissionProgress>;
    if (!parsed || !Array.isArray(parsed.records)) return [];

    const seen = new Set<string>();
    const cleanRecords: StoredClueRecord[] = [];
    for (const item of parsed.records) {
      if (
        item &&
        typeof item.clueId === "string" &&
        typeof item.discoveredAt === "string" &&
        validClueIds.has(item.clueId) &&
        !seen.has(item.clueId)
      ) {
        seen.add(item.clueId);
        cleanRecords.push({
          clueId: item.clueId,
          discoveredAt: item.discoveredAt,
        });
      }
    }
    return cleanRecords;
  } catch {
    return [];
  }
}

function writeStoredRecords(
  missionId: string,
  records: readonly StoredClueRecord[],
  storage: InvestigationStorageAdapter | null
): void {
  if (!missionId || !storage) return;
  const payload: StoredMissionProgress = {
    missionId,
    records: [...records],
  };
  try {
    storage.setItem(getMissionStorageKey(missionId), JSON.stringify(payload));
  } catch {
    // Ignore quota or storage restriction errors cleanly
  }
}

function toDiscoveredClue(
  clue: EchoClue,
  discoveredAt: string
): DiscoveredClue {
  return {
    clueId: clue.id,
    missionId: clue.missionId,
    sourceType: clue.sourceType,
    sourceId: clue.sourceId,
    title: clue.title,
    description: clue.description,
    evidence: clue.evidence,
    discoveredAt,
  };
}

export function buildProgressFromRecords(
  missionId: string,
  records: readonly StoredClueRecord[]
): InvestigationProgress {
  const mission = getMissionById(missionId);
  if (!mission) {
    return createEmptyProgress(missionId);
  }

  const clueMap = new Map(mission.clues.map((c) => [c.id, c]));
  const seen = new Set<string>();
  const discoveredClueIds: string[] = [];
  const discoveredClues: DiscoveredClue[] = [];

  for (const record of records) {
    if (seen.has(record.clueId)) continue;
    const clue = clueMap.get(record.clueId);
    if (!clue) continue;
    seen.add(record.clueId);
    discoveredClueIds.push(clue.id);
    discoveredClues.push(toDiscoveredClue(clue, record.discoveredAt));
  }

  const totalClues = mission.clues.length;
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

export function getMissionSourceClues(
  missionId: string,
  sourceType: EchoClue["sourceType"],
  sourceId: string
): readonly EchoClue[] {
  if (!missionId || !sourceId) return [];
  const mission = getMissionById(missionId);
  if (!mission) return [];

  return getCluesBySource(sourceType, sourceId).filter(
    (clue) => clue.missionId === mission.id
  );
}

export function getSourceInvestigationSummary(
  missionId: string,
  sourceType: EchoClue["sourceType"],
  sourceId: string,
  progress: InvestigationProgress
): SourceInvestigationSummary {
  const sourceClues = getMissionSourceClues(missionId, sourceType, sourceId);
  const discoveredMap = new Map(
    progress.discoveredClues.map((dc) => [dc.clueId, dc])
  );

  const leads: ClueLeadSummary[] = sourceClues.map((clue) => {
    const found = discoveredMap.get(clue.id) ?? null;
    return {
      clueId: clue.id,
      missionId: clue.missionId,
      sourceType: clue.sourceType,
      sourceId: clue.sourceId,
      title: clue.title,
      collected: found !== null,
      discoveredClue: found,
    };
  });

  const collectedCount = leads.filter((l) => l.collected).length;
  const totalSourceClues = leads.length;
  const remainingCount = totalSourceClues - collectedCount;

  return {
    missionId,
    sourceType,
    sourceId,
    isInvestigatable: totalSourceClues > 0,
    totalSourceClues,
    collectedCount,
    remainingCount,
    allCollected: totalSourceClues > 0 && remainingCount === 0,
    leads,
  };
}

export function getUndiscoveredCluesForSource(
  missionId: string,
  sourceType: EchoClue["sourceType"],
  sourceId: string,
  progress: InvestigationProgress
): readonly Pick<EchoClue, "id" | "missionId" | "sourceType" | "sourceId" | "title">[] {
  const discoveredSet = new Set(progress.discoveredClueIds);
  return getMissionSourceClues(missionId, sourceType, sourceId)
    .filter((clue) => !discoveredSet.has(clue.id))
    .map(({ id, missionId: mId, sourceType: sType, sourceId: sId, title }) => ({
      id,
      missionId: mId,
      sourceType: sType,
      sourceId: sId,
      title,
    }));
}

export function getInvestigationProgress(
  missionId: string,
  storage: InvestigationStorageAdapter | null = getDefaultStorage()
): InvestigationProgress {
  if (!missionId || !getMissionById(missionId)) {
    return createEmptyProgress(missionId);
  }
  const records = readStoredRecords(missionId, storage);
  return buildProgressFromRecords(missionId, records);
}

/**
 * Developer 3 integration helper:
 * Returns only clues that the player has actually collected for the mission.
 */
export function getDiscoveredCluesForMission(
  missionId: string,
  storage: InvestigationStorageAdapter | null = getDefaultStorage()
): DiscoveredClue[] {
  return getInvestigationProgress(missionId, storage).discoveredClues;
}

export function collectClue(
  missionId: string,
  sourceType: EchoClue["sourceType"],
  sourceId: string,
  clueId: string,
  storage: InvestigationStorageAdapter | null = getDefaultStorage(),
  nowIso: string = new Date().toISOString()
): CollectClueResult {
  const mission = getMissionById(missionId);
  if (!mission) {
    return {
      status: "invalid",
      message: "Invalid mission ID.",
      clue: null,
      progress: createEmptyProgress(missionId),
    };
  }

  const clue = getClueById(clueId);
  if (
    !clue ||
    clue.missionId !== mission.id ||
    clue.sourceType !== sourceType ||
    clue.sourceId !== sourceId
  ) {
    return {
      status: "invalid",
      message: "Clue does not belong to this mission source.",
      clue: null,
      progress: getInvestigationProgress(missionId, storage),
    };
  }

  const existingRecords = readStoredRecords(missionId, storage);
  const existingRecord = existingRecords.find((r) => r.clueId === clue.id);

  if (existingRecord) {
    const progress = buildProgressFromRecords(missionId, existingRecords);
    return {
      status: "already_discovered",
      message: "You have already collected this clue.",
      clue: toDiscoveredClue(clue, existingRecord.discoveredAt),
      progress,
    };
  }

  const updatedRecords: StoredClueRecord[] = [
    ...existingRecords,
    { clueId: clue.id, discoveredAt: nowIso },
  ];
  writeStoredRecords(missionId, updatedRecords, storage);

  const discoveredClue = toDiscoveredClue(clue, nowIso);
  const progress = buildProgressFromRecords(missionId, updatedRecords);

  return {
    status: "newly_collected",
    message: `Evidence collected: ${clue.title}`,
    clue: discoveredClue,
    progress,
  };
}

export function resetMissionInvestigation(
  missionId: string,
  storage: InvestigationStorageAdapter | null = getDefaultStorage()
): InvestigationProgress {
  if (missionId && storage) {
    storage.removeItem(getMissionStorageKey(missionId));
  }
  return createEmptyProgress(missionId);
}
