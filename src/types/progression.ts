import type { MissionProgressStatus } from "./database";

export interface MissionScoreBreakdown {
  cluePoints: number;
  puzzlePoints: number;
  completionBonus: number;
  totalMissionScore: number;
}

export interface PuzzleScoreBreakdown {
  maxPoints: number;
  hintsUsedCount: number;
  hintPenaltyTotal: number;
  pointsAwarded: number;
}

export type AchievementCategory = "investigation" | "puzzles" | "missions" | "mastery";

export interface AchievementDefinition {
  code: string;
  title: string;
  description: string;
  category: AchievementCategory;
  missionId: string | null;
}

export interface PlayerAchievementItem extends AchievementDefinition {
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface MissionProgressionOverview {
  missionId: string;
  slug: string;
  title: string;
  status: MissionProgressStatus;
  accessible: boolean;
  unlockRequirement: string | null;
  score: number;
  scoreBreakdown: MissionScoreBreakdown;
  discoveredCluesCount: number;
  totalCluesCount: number;
  solvedPuzzlesCount: number;
  totalPuzzlesCount: number;
}
