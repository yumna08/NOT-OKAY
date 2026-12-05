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
    badge: "Threat Detector",
    accentClass: "border-[#BA88AE]/60 bg-[#5B3765]/50 text-[#F3CCDE]",
    description: "Evaluate scenario signals and select verified answers.",
  },
  find_the_clue: {
    badge: "Evidence Scanner",
    accentClass: "border-[#D6A8C4]/60 bg-[#5B3765]/70 text-[#F3CCDE]",
    description: "Connect evidence discovered inside EchoSpace.",
  },
  match_the_action: {
    badge: "Defense Link",
    accentClass: "border-[#D6A8C4]/60 bg-[#9E6899]/35 text-[#FBF7FA]",
    description: "Link each digital safety threat with its safest response.",
  },
  unlock_room: {
    badge: "Vault Override",
    accentClass: "border-emerald-400/50 bg-emerald-500/20 text-emerald-200",
    description: "Final security override verifying clues and prior locks.",
  },
};
