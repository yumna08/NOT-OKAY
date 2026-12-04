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

export function calculateMissionScore(params: {
  discoveredCluesCount: number;
  puzzlePointsAwarded: number;
  completionRewarded: boolean;
}): number {
  const cluePoints =
    Math.max(0, params.discoveredCluesCount) * CLUE_DISCOVERY_POINTS;
  const completionPoints = params.completionRewarded
    ? MISSION_COMPLETION_BONUS
    : 0;
  return (
    cluePoints + Math.max(0, params.puzzlePointsAwarded) + completionPoints
  );
}

export function evaluateAchievementsForMission(params: {
  missionId: string;
  discoveredCluesCount: number;
  totalMissionClues: number;
  missionCompleted: boolean;
  completedMissionsCount: number;
}): string[] {
  const unlocked: string[] = [];

  if (params.discoveredCluesCount >= 1) {
    unlocked.push("first_clue_found");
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
