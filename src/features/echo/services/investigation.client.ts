import type {
  DiscoveredClue,
  EchoClue,
  InvestigationProgress,
  PublicClueLead,
} from "../../../types/investigation";
import type {
  ClueLeadSummary,
  CollectClueResult,
  InvestigationStorageAdapter,
  SourceInvestigationSummary,
} from "../types/investigation.types";

const CLIENT_STORAGE_PREFIX = "echo:investigation:v1:";

interface StoredClientProgress {
  missionId: string;
  clues: DiscoveredClue[];
}

export function getClientMissionStorageKey(missionId: string): string {
  return `${CLIENT_STORAGE_PREFIX}${missionId}`;
}

export function createClientMemoryStorage(): InvestigationStorageAdapter {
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

function getBrowserStorage(): InvestigationStorageAdapter | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function buildEmptyClientProgress(
  missionId: string,
  totalClues: number
): InvestigationProgress {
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

function computeProgress(
  missionId: string,
  totalClues: number,
  discoveredClues: DiscoveredClue[]
): InvestigationProgress {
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

function readValidStoredClues(
  missionId: string,
  clueLeads: readonly PublicClueLead[],
  storage: InvestigationStorageAdapter | null
): DiscoveredClue[] {
  if (!missionId || !storage) return [];

  const leadMap = new Map(clueLeads.map((lead) => [lead.id, lead]));
  let raw: string | null = null;
  try {
    raw = storage.getItem(getClientMissionStorageKey(missionId));
  } catch {
    return [];
  }
  if (!raw) return [];

  try {
    const parsed = JSON.parse(raw) as Partial<StoredClientProgress>;
    if (!parsed || !Array.isArray(parsed.clues)) return [];

    const seen = new Set<string>();
    const validClues: DiscoveredClue[] = [];

    for (const item of parsed.clues) {
      if (
        !item ||
        typeof item.clueId !== "string" ||
        typeof item.title !== "string" ||
        typeof item.description !== "string" ||
        typeof item.evidence !== "string" ||
        typeof item.discoveredAt !== "string"
      ) {
        continue;
      }

      const lead = leadMap.get(item.clueId);
      if (!lead || seen.has(lead.id)) continue;

      seen.add(lead.id);
      validClues.push({
        clueId: lead.id,
        missionId: lead.missionId,
        sourceType: lead.sourceType,
        sourceId: lead.sourceId,
        title: lead.title,
        description: item.description,
        evidence: item.evidence,
        discoveredAt: item.discoveredAt,
      });
    }

    return validClues;
  } catch {
    return [];
  }
}

function writeStoredClues(
  missionId: string,
  clues: readonly DiscoveredClue[],
  storage: InvestigationStorageAdapter | null
): void {
  if (!missionId || !storage) return;
  const payload: StoredClientProgress = {
    missionId,
    clues: [...clues],
  };
  try {
    storage.setItem(
      getClientMissionStorageKey(missionId),
      JSON.stringify(payload)
    );
  } catch {
    // Ignore storage quota or privacy-mode write restrictions safely
  }
}

export function getClientInvestigationProgress(
  missionId: string,
  clueLeads: readonly PublicClueLead[],
  storage: InvestigationStorageAdapter | null = getBrowserStorage()
): InvestigationProgress {
  if (!missionId) {
    return buildEmptyClientProgress(missionId, 0);
  }
  const clues = readValidStoredClues(missionId, clueLeads, storage);
  return computeProgress(missionId, clueLeads.length, clues);
}

export function saveClientDiscoveredClue(
  missionId: string,
  clueLeads: readonly PublicClueLead[],
  clue: DiscoveredClue,
  storage: InvestigationStorageAdapter | null = getBrowserStorage()
): CollectClueResult {
  const lead = clueLeads.find(
    (l) =>
      l.id === clue.clueId &&
      l.missionId === missionId &&
      l.sourceType === clue.sourceType &&
      l.sourceId === clue.sourceId
  );

  if (!lead) {
    return {
      status: "invalid",
      message: "Clue does not belong to this mission source.",
      clue: null,
      progress: getClientInvestigationProgress(missionId, clueLeads, storage),
    };
  }

  const existing = readValidStoredClues(missionId, clueLeads, storage);
  const found = existing.find((item) => item.clueId === lead.id);

  if (found) {
    return {
      status: "already_discovered",
      message: "You have already collected this clue.",
      clue: found,
      progress: computeProgress(missionId, clueLeads.length, existing),
    };
  }

  const sanitized: DiscoveredClue = {
    clueId: lead.id,
    missionId: lead.missionId,
    sourceType: lead.sourceType,
    sourceId: lead.sourceId,
    title: lead.title,
    description: clue.description,
    evidence: clue.evidence,
    discoveredAt: clue.discoveredAt,
  };

  const updated = [...existing, sanitized];
  writeStoredClues(missionId, updated, storage);

  return {
    status: "newly_collected",
    message: `Evidence collected: ${lead.title}`,
    clue: sanitized,
    progress: computeProgress(missionId, clueLeads.length, updated),
  };
}

export function resetClientInvestigation(
  missionId: string,
  clueLeads: readonly PublicClueLead[],
  storage: InvestigationStorageAdapter | null = getBrowserStorage()
): InvestigationProgress {
  if (missionId && storage) {
    try {
      storage.removeItem(getClientMissionStorageKey(missionId));
    } catch {
      // Ignore storage restriction errors safely
    }
  }
  return buildEmptyClientProgress(missionId, clueLeads.length);
}

export function buildClientSourceSummary(
  missionId: string,
  sourceType: EchoClue["sourceType"],
  sourceId: string,
  clueLeads: readonly PublicClueLead[],
  progress: InvestigationProgress
): SourceInvestigationSummary {
  const sourceLeads = clueLeads.filter(
    (lead) =>
      lead.missionId === missionId &&
      lead.sourceType === sourceType &&
      lead.sourceId === sourceId
  );

  const discoveredMap = new Map(
    progress.discoveredClues.map((dc) => [dc.clueId, dc])
  );

  const leads: ClueLeadSummary[] = sourceLeads.map((lead) => {
    const found = discoveredMap.get(lead.id) ?? null;
    return {
      clueId: lead.id,
      missionId: lead.missionId,
      sourceType: lead.sourceType,
      sourceId: lead.sourceId,
      title: lead.title,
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
