import type {
  MissionScoreBreakdown,
  PlayerAchievementItem,
} from "@/types/progression";
import type { PuzzleKind, PublicPuzzle } from "@/types/puzzle";

export interface PuzzleStageRecord {
  puzzle: PublicPuzzle;
  alreadySolved: boolean;
  attemptCount: number;
  usedHintIndices: number[];
  revealedHints: Record<number, string>;
  missingClueIds: string[];
  missingPrerequisitePuzzleIds: string[];
  explanation?: string;
}

export interface MissionCompletionSummary {
  missionId: string;
  missionTitle: string;
  totalScore: number;
  missionScore: number;
  bonusAwarded: number;
  alreadyCompleted: boolean;
  unlockedNextMissionId: string | null;
  puzzlesCompletedCount: number;
  totalPuzzlesCount: number;
  cluesDiscoveredCount: number;
  totalCluesCount: number;
  isGuestPreview: boolean;
  scoreBreakdown?: MissionScoreBreakdown;
  newlyUnlockedAchievements?: PlayerAchievementItem[];
  takeaways: Array<{
    puzzleId: string;
    title: string;
    explanation: string;
  }>;
}

export const PUZZLE_KIND_LABELS: Record<
  PuzzleKind,
  { badge: string; accentClass: string; description: string }
> = {
  multiple_choice: {
    badge: "Multiple Choice",
    accentClass: "border-sky-500/40 bg-sky-500/15 text-sky-200",
    description: "Evaluate scenario signals and select verified answers.",
  },
  find_the_clue: {
    badge: "Find the Clue",
    accentClass: "border-violet-500/40 bg-violet-500/15 text-violet-200",
    description: "Connect evidence discovered inside the EchoSpace simulation.",
  },
  match_the_action: {
    badge: "Match the Action",
    accentClass: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    description: "Pair each digital safety risk with the safest protective step.",
  },
  unlock_room: {
    badge: "Unlock the Room",
    accentClass: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    description: "Final security override verifying clues and prior stages.",
  },
};
