export interface PuzzleAnswerOption {
  id: string;
  label: string;
}

export interface PublicPuzzle {
  id: string;
  missionId: string;
  title: string;
  prompt: string;
  questionType: "single_choice" | "multi_select" | "text_match";
  options: PuzzleAnswerOption[];
  requiredClueIds: string[];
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
  feedback: string;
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
