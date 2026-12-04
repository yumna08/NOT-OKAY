export const ECHO_MISSION_IDS = [
  "mission-01",
  "mission-02",
  "mission-03",
] as const;

export type EchoMissionId = (typeof ECHO_MISSION_IDS)[number];

export interface EchoClue {
  id: string;
  missionId: string;
  sourceType: "profile" | "post" | "message";
  sourceId: string;
  title: string;
  description: string;
  evidence: string;
}

export interface PublicClueLead {
  id: string;
  missionId: string;
  sourceType: EchoClue["sourceType"];
  sourceId: string;
  title: string;
}

export interface DiscoveredClue {
  clueId: string;
  missionId: string;
  sourceType: EchoClue["sourceType"];
  sourceId: string;
  title: string;
  description: string;
  evidence: string;
  discoveredAt: string;
}

export interface InvestigationProgress {
  missionId: string;
  discoveredClueIds: string[];
  discoveredClues: DiscoveredClue[];
  totalClues: number;
  discoveredCount: number;
  remainingCount: number;
  completionPercentage: number;
}
