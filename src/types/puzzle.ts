import type {
  PlayerAchievementItem,
  PuzzleScoreBreakdown,
} from "./progression";

export type PuzzleKind =
  | "multiple_choice"
  | "find_the_clue"
  | "match_the_action"
  | "unlock_room";

export interface PuzzleAnswerOption {
  id: string;
  label: string;
}

export interface PuzzleMatchItem {
  id: string;
  situation: string;
}

export interface PublicPuzzle {
  id: string;
  missionId: string;
  stageNumber: number;
  puzzleKind: PuzzleKind;
  title: string;
  prompt: string;
  questionType: "single_choice" | "multi_select" | "text_match" | "match_pairs";
  options: PuzzleAnswerOption[];
  matchItems?: PuzzleMatchItem[];
  requiredClueIds: string[];
  prerequisitePuzzleIds: string[];
  maxPoints: number;
  hintCount: number;
}

export interface PuzzleSubmissionRequest {
  answer: string | string[];
}

export interface PuzzleSubmissionResult {
  puzzleId: string;
  missionId: string;
  isCorrect: boolean;
  alreadySolved: boolean;
  pointsAwarded: number;
  totalScore: number;
  missionScore?: number;
  scoreBreakdown?: PuzzleScoreBreakdown;
  newlyUnlockedAchievements?: PlayerAchievementItem[];
  feedback: string;
  explanation?: string;
  attemptCount: number;
}

export interface PuzzleHintResponse {
  puzzleId: string;
  missionId: string;
  hintIndex: number;
  hint: string;
  alreadyUsed: boolean;
  remainingHints: number;
}
