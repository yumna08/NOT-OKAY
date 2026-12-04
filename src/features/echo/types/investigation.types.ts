import type {
  DiscoveredClue,
  EchoClue,
  InvestigationProgress,
} from "../../../types/investigation";

export interface InvestigationStorageAdapter {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
  removeItem: (key: string) => void;
}

export interface ClueLeadSummary {
  clueId: string;
  missionId: string;
  sourceType: EchoClue["sourceType"];
  sourceId: string;
  title: string;
  collected: boolean;
  discoveredClue: DiscoveredClue | null;
}

export interface SourceInvestigationSummary {
  missionId: string;
  sourceType: EchoClue["sourceType"];
  sourceId: string;
  isInvestigatable: boolean;
  totalSourceClues: number;
  collectedCount: number;
  remainingCount: number;
  allCollected: boolean;
  leads: ClueLeadSummary[];
}

export interface CollectClueResult {
  status: "newly_collected" | "already_discovered" | "invalid";
  message: string;
  clue: DiscoveredClue | null;
  progress: InvestigationProgress;
}
