"use server";

import { getMissionById } from "../../../../features/echo/services/scenario.service";
import { getServerPuzzleDefinition } from "../../../../lib/scoring/puzzle-registry";
import {
  calculatePuzzlePoints,
  calculatePuzzleScoreBreakdown,
} from "../../../../lib/scoring/scoring.service";
import type { PuzzleHintResponse, PuzzleSubmissionResult } from "../../../../types/puzzle";

export interface GuestPuzzleActionResult {
  ok: boolean;
  code?: string;
  error?: string;
  data?: PuzzleSubmissionResult;
}

export interface GuestHintActionResult {
  ok: boolean;
  code?: string;
  error?: string;
  data?: PuzzleHintResponse;
}

/**
 * Server-side evaluator strictly scoped to Mission 01 for unauthenticated
 * Guest Explorers when Supabase anonymous sign-in is inactive/unavailable.
 * Never exposes answers to the client, never grants access to Missions 02-03,
 * and never persists database scores or unlocks subsequent missions.
 */
export async function validateGuestMission01PuzzleAction(params: {
  puzzleId: string;
  answer: string | string[];
  discoveredClueIds: string[];
  solvedPuzzleIds: string[];
  hintsUsedCount: number;
}): Promise<GuestPuzzleActionResult> {
  const def = getServerPuzzleDefinition(params.puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      error: `Puzzle "${params.puzzleId}" was not found.`,
    };
  }

  if (def.missionId !== "mission-01") {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      error: "Sign in and complete previous missions to unlock this room.",
    };
  }

  const mission = getMissionById(def.missionId);
  const validClueSet = new Set(mission?.clues.map((c) => c.id) ?? []);
  const discoveredSet = new Set(
    params.discoveredClueIds.filter((id) => validClueSet.has(id))
  );

  const missingClues = def.requiredClueIds.filter(
    (cid) => !discoveredSet.has(cid)
  );
  if (missingClues.length > 0) {
    return {
      ok: false,
      code: "REQUIRED_CLUES_MISSING",
      error: `Discover all required EchoSpace clues first (${missingClues.length} remaining for this challenge).`,
    };
  }

  const solvedSet = new Set(params.solvedPuzzleIds);
  const missingPrereqs = def.prerequisitePuzzleIds.filter(
    (pid) => !solvedSet.has(pid)
  );
  if (missingPrereqs.length > 0) {
    return {
      ok: false,
      code: "PREREQUISITE_PUZZLES_INCOMPLETE",
      error: "Complete previous puzzle stages before submitting this lock.",
    };
  }

  const alreadySolved = solvedSet.has(def.id);
  if (alreadySolved) {
    return {
      ok: true,
      data: {
        puzzleId: def.id,
        missionId: def.missionId,
        isCorrect: true,
        alreadySolved: true,
        pointsAwarded: 0,
        totalScore: 0,
        feedback: "Puzzle already solved in this browser preview.",
        explanation: def.educationalExplanation,
        attemptCount: 1,
      },
    };
  }

  const evaluation = def.validateAnswer(params.answer);
  const pointsAwarded = evaluation.isCorrect
    ? calculatePuzzlePoints(def.maxPoints, params.hintsUsedCount)
    : 0;
  const scoreBreakdown = calculatePuzzleScoreBreakdown({
    maxPoints: def.maxPoints,
    hintsUsedCount: params.hintsUsedCount,
    isCorrect: evaluation.isCorrect,
    alreadySolved: false,
  });

  return {
    ok: true,
    data: {
      puzzleId: def.id,
      missionId: def.missionId,
      isCorrect: evaluation.isCorrect,
      alreadySolved: false,
      pointsAwarded,
      totalScore: 0,
      scoreBreakdown,
      feedback: evaluation.feedback,
      ...(evaluation.isCorrect
        ? { explanation: def.educationalExplanation }
        : {}),
      attemptCount: 1,
    },
  };
}

export async function requestGuestMission01HintAction(
  puzzleId: string,
  hintIndex: number
): Promise<GuestHintActionResult> {
  const def = getServerPuzzleDefinition(puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      error: `Puzzle "${puzzleId}" was not found.`,
    };
  }

  if (def.missionId !== "mission-01") {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      error: "Sign in and complete previous missions to unlock this room.",
    };
  }

  if (hintIndex < 0 || hintIndex >= def.hints.length) {
    return {
      ok: false,
      code: "INVALID_HINT_INDEX",
      error: `Hint index ${hintIndex} is unavailable for this puzzle.`,
    };
  }

  return {
    ok: true,
    data: {
      puzzleId: def.id,
      missionId: def.missionId,
      hintIndex,
      hint: def.hints[hintIndex]!,
      alreadyUsed: false,
      remainingHints: Math.max(0, def.hints.length - (hintIndex + 1)),
    },
  };
}
