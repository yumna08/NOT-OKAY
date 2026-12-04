import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getServerPuzzleDefinition,
  toPublicPuzzle,
} from "../lib/scoring/puzzle-registry";
import { calculatePuzzlePoints } from "../lib/scoring/scoring.service";
import type { Database } from "../types/database";
import type {
  PublicPuzzle,
  PuzzleHintResponse,
  PuzzleSubmissionResult,
} from "../types/puzzle";
import {
  getMissionAccessMap,
  isMissionAccessibleForPlayer,
  type MissionServiceResult,
} from "./mission.service";
import { recalculateScoresAndAchievements } from "./progress.service";

type PuzzleCompletionRow =
  Database["public"]["Tables"]["puzzle_completions"]["Row"];
type PuzzleHintRow =
  Database["public"]["Tables"]["puzzle_hint_usages"]["Row"];

export interface PublicPuzzleWithStatus {
  puzzle: PublicPuzzle;
  alreadySolved: boolean;
  attemptCount: number;
  usedHintIndices: number[];
}

export async function getPublicPuzzleForPlayer(
  puzzleId: string,
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<MissionServiceResult<PublicPuzzleWithStatus>> {
  const def = getServerPuzzleDefinition(puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      message: `Puzzle "${puzzleId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(
    def.missionId,
    userId,
    progressMap
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const [{ data: completion }, { data: attempts }, { data: hints }] =
    await Promise.all([
      supabase
        .from("puzzle_completions")
        .select("*")
        .eq("user_id", userId)
        .eq("puzzle_id", def.id)
        .maybeSingle(),
      supabase
        .from("puzzle_attempts")
        .select("id")
        .eq("user_id", userId)
        .eq("puzzle_id", def.id),
      supabase
        .from("puzzle_hint_usages")
        .select("*")
        .eq("user_id", userId)
        .eq("puzzle_id", def.id),
    ]);

  const hintRows = (hints ?? []) as PuzzleHintRow[];

  return {
    ok: true,
    data: {
      puzzle: toPublicPuzzle(def),
      alreadySolved: Boolean(completion),
      attemptCount: (attempts ?? []).length,
      usedHintIndices: hintRows
        .map((h) => h.hint_index)
        .sort((a, b) => a - b),
    },
  };
}

export async function submitPuzzleAnswerForPlayer(
  puzzleId: string,
  supabase: SupabaseClient<Database>,
  userId: string,
  answer: string | string[]
): Promise<MissionServiceResult<PuzzleSubmissionResult>> {
  const def = getServerPuzzleDefinition(puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      message: `Puzzle "${puzzleId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(
    def.missionId,
    userId,
    progressMap
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const [{ data: existingCompletion }, { data: existingAttempts }] =
    await Promise.all([
      supabase
        .from("puzzle_completions")
        .select("*")
        .eq("user_id", userId)
        .eq("puzzle_id", def.id)
        .maybeSingle(),
      supabase
        .from("puzzle_attempts")
        .select("id")
        .eq("user_id", userId)
        .eq("puzzle_id", def.id),
    ]);

  const completionRow = existingCompletion as PuzzleCompletionRow | null;
  const priorAttemptCount = (existingAttempts ?? []).length;

  if (completionRow) {
    const { totalScore } = await recalculateScoresAndAchievements(
      supabase,
      userId,
      def.missionId
    );
    return {
      ok: true,
      data: {
        puzzleId: def.id,
        missionId: def.missionId,
        isCorrect: true,
        alreadySolved: true,
        pointsAwarded: 0,
        totalScore,
        feedback: "Puzzle already solved; points are only awarded once.",
        attemptCount: priorAttemptCount,
      },
    };
  }

  const evaluation = def.validateAnswer(answer);
  let pointsAwarded = 0;

  if (evaluation.isCorrect) {
    const { data: hintsUsed } = await supabase
      .from("puzzle_hint_usages")
      .select("hint_index")
      .eq("user_id", userId)
      .eq("puzzle_id", def.id);

    const hintsCount = (hintsUsed ?? []).length;
    const candidatePoints = calculatePuzzlePoints(def.maxPoints, hintsCount);

    const { error: completionInsertErr } = await supabase
      .from("puzzle_completions")
      .insert({
        user_id: userId,
        mission_id: def.missionId,
        puzzle_id: def.id,
        points_awarded: candidatePoints,
      });

    if (!completionInsertErr) {
      pointsAwarded = candidatePoints;
    } else if (completionInsertErr.code === "23505") {
      // Concurrent duplicate submit: no second reward
      pointsAwarded = 0;
    } else {
      return {
        ok: false,
        code: "PUZZLE_SAVE_FAILED",
        message: "Failed to record puzzle completion.",
        status: 500,
      };
    }
  }

  await supabase.from("puzzle_attempts").insert({
    user_id: userId,
    mission_id: def.missionId,
    puzzle_id: def.id,
    submitted_answer: answer,
    is_correct: evaluation.isCorrect,
    points_awarded: pointsAwarded,
  });

  const { totalScore } = await recalculateScoresAndAchievements(
    supabase,
    userId,
    def.missionId
  );

  return {
    ok: true,
    data: {
      puzzleId: def.id,
      missionId: def.missionId,
      isCorrect: evaluation.isCorrect,
      alreadySolved: false,
      pointsAwarded,
      totalScore,
      feedback: evaluation.feedback,
      attemptCount: priorAttemptCount + 1,
    },
  };
}

export async function requestPuzzleHintForPlayer(
  puzzleId: string,
  supabase: SupabaseClient<Database>,
  userId: string,
  hintIndex: number
): Promise<MissionServiceResult<PuzzleHintResponse>> {
  const def = getServerPuzzleDefinition(puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      message: `Puzzle "${puzzleId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(supabase, userId);
  const access = isMissionAccessibleForPlayer(
    def.missionId,
    userId,
    progressMap
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  if (hintIndex < 0 || hintIndex >= def.hints.length) {
    return {
      ok: false,
      code: "INVALID_HINT_INDEX",
      message: `Hint index ${hintIndex} is unavailable for this puzzle.`,
      status: 400,
    };
  }

  const { data: existingHint } = await supabase
    .from("puzzle_hint_usages")
    .select("*")
    .eq("user_id", userId)
    .eq("puzzle_id", def.id)
    .eq("hint_index", hintIndex)
    .maybeSingle();

  const alreadyUsed = Boolean(existingHint);
  if (!alreadyUsed) {
    await supabase.from("puzzle_hint_usages").upsert(
      {
        user_id: userId,
        mission_id: def.missionId,
        puzzle_id: def.id,
        hint_index: hintIndex,
      },
      { onConflict: "user_id,puzzle_id,hint_index" }
    );
  }

  const { data: usedRows } = await supabase
    .from("puzzle_hint_usages")
    .select("hint_index")
    .eq("user_id", userId)
    .eq("puzzle_id", def.id);

  const usedCount = (usedRows ?? []).length;

  return {
    ok: true,
    data: {
      puzzleId: def.id,
      missionId: def.missionId,
      hintIndex,
      hint: def.hints[hintIndex]!,
      alreadyUsed,
      remainingHints: Math.max(0, def.hints.length - usedCount),
    },
  };
}
