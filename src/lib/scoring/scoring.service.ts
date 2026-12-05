import type {
  MissionScoreBreakdown,
  PuzzleScoreBreakdown,
} from "../../types/progression";

export const CLUE_DISCOVERY_POINTS = 25;
export const MISSION_COMPLETION_BONUS = 100;
export const HINT_PENALTY_POINTS = 10;
export const MINIMUM_SOLVE_POINTS = 10;

export function calculatePuzzlePoints(
  maxPoints: number,
  hintsUsedCount: number
): number {
  const penalty = Math.max(0, hintsUsedCount) * HINT_PENALTY_POINTS;
  return Math.max(MINIMUM_SOLVE_POINTS, maxPoints - penalty);
}

export function calculatePuzzleScoreBreakdown(params: {
  maxPoints: number;
  hintsUsedCount: number;
  isCorrect: boolean;
  alreadySolved: boolean;
}): PuzzleScoreBreakdown {
  const safeHints = Math.max(0, params.hintsUsedCount);
  const rawPenalty = safeHints * HINT_PENALTY_POINTS;

  if (!params.isCorrect || params.alreadySolved) {
    return {
      maxPoints: params.maxPoints,
      hintsUsedCount: safeHints,
      hintPenaltyTotal: 0,
      pointsAwarded: 0,
    };
  }

  const pointsAwarded = calculatePuzzlePoints(params.maxPoints, safeHints);
  const appliedPenalty = Math.max(0, params.maxPoints - pointsAwarded);
  return {
    maxPoints: params.maxPoints,
    hintsUsedCount: safeHints,
    hintPenaltyTotal: Math.min(rawPenalty, appliedPenalty),
    pointsAwarded,
  };
}

export function calculateMissionScoreBreakdown(params: {
  discoveredCluesCount: number;
  puzzlePointsAwarded: number;
  completionRewarded: boolean;
}): MissionScoreBreakdown {
  const cluePoints =
    Math.max(0, params.discoveredCluesCount) * CLUE_DISCOVERY_POINTS;
  const puzzlePoints = Math.max(0, params.puzzlePointsAwarded);
  const completionBonus = params.completionRewarded
    ? MISSION_COMPLETION_BONUS
    : 0;
  return {
    cluePoints,
    puzzlePoints,
    completionBonus,
    totalMissionScore: cluePoints + puzzlePoints + completionBonus,
  };
}

export function calculateMissionScore(params: {
  discoveredCluesCount: number;
  puzzlePointsAwarded: number;
  completionRewarded: boolean;
}): number {
  return calculateMissionScoreBreakdown(params).totalMissionScore;
}

export function evaluateAchievementsForMission(params: {
  missionId: string;
  discoveredCluesCount: number;
  totalMissionClues: number;
  missionCompleted: boolean;
  completedMissionsCount: number;
  solvedPuzzlesCount?: number;
}): string[] {
  const unlocked: string[] = [];

  if (params.discoveredCluesCount >= 1) {
    unlocked.push("first_clue_found");
  }

  if ((params.solvedPuzzlesCount ?? 0) >= 1) {
    unlocked.push("first_puzzle_solved");
  }

  if (
    params.totalMissionClues > 0 &&
    params.discoveredCluesCount >= params.totalMissionClues
  ) {
    unlocked.push(`all_clues_${params.missionId}`);
  }

  if (params.missionCompleted) {
    unlocked.push(`completed_${params.missionId}`);
  }

  if (params.completedMissionsCount >= 3) {
    unlocked.push("ctrl_her_graduate");
  }

  return unlocked;
}
