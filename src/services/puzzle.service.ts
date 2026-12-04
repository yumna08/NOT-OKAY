import type { SupabaseClient } from "@supabase/supabase-js";
import {
  getServerPuzzleDefinition,
  toPublicPuzzle,
} from "../lib/scoring/puzzle-registry";
import {
  calculatePuzzlePoints,
  calculatePuzzleScoreBreakdown,
} from "../lib/scoring/scoring.service";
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
  revealedHints: Record<number, string>;
  missingClueIds: string[];
  missingPrerequisitePuzzleIds: string[];
  explanation?: string;
}

async function getMissingPrerequisitesForPlayer(
  def: ReturnType<typeof getServerPuzzleDefinition> & object,
  supabase: SupabaseClient<Database>,
  userId: string
): Promise<{
  missingClueIds: string[];
  missingPrerequisitePuzzleIds: string[];
}> {
  const [{ data: discoveredRows }, { data: completionRows }] =
    await Promise.all([
      supabase
        .from("discovered_clues")
        .select("clue_id")
        .eq("user_id", userId)
        .eq("mission_id", def.missionId),
      supabase
        .from("puzzle_completions")
        .select("puzzle_id")
        .eq("user_id", userId)
        .eq("mission_id", def.missionId),
    ]);

  const discoveredSet = new Set(
    ((discoveredRows ?? []) as Array<{ clue_id: string }>).map(
      (r) => r.clue_id
    )
  );
  const completedSet = new Set(
    ((completionRows ?? []) as Array<{ puzzle_id: string }>).map(
      (r) => r.puzzle_id
    )
  );

  const missingClueIds = def.requiredClueIds.filter(
    (cid) => !discoveredSet.has(cid)
  );
  const missingPrerequisitePuzzleIds = def.prerequisitePuzzleIds.filter(
    (pid) => !completedSet.has(pid)
  );

  return { missingClueIds, missingPrerequisitePuzzleIds };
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

  const [{ data: completion }, { data: attempts }, { data: hints }, prereqs] =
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
      getMissingPrerequisitesForPlayer(def, supabase, userId),
    ]);

  const hintRows = (hints ?? []) as PuzzleHintRow[];
  const usedHintIndices = hintRows
    .map((h) => h.hint_index)
    .sort((a, b) => a - b);
  const revealedHints: Record<number, string> = {};
  for (const idx of usedHintIndices) {
    const hintText = def.hints[idx];
    if (typeof hintText === "string") {
      revealedHints[idx] = hintText;
    }
  }
  const solved = Boolean(completion);

  return {
    ok: true,
    data: {
      puzzle: toPublicPuzzle(def),
      alreadySolved: solved,
      attemptCount: (attempts ?? []).length,
      usedHintIndices,
      revealedHints,
      missingClueIds: prereqs.missingClueIds,
      missingPrerequisitePuzzleIds: prereqs.missingPrerequisitePuzzleIds,
      ...(solved ? { explanation: def.educationalExplanation } : {}),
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
    const { missionScore, totalScore } = await recalculateScoresAndAchievements(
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
        missionScore,
        scoreBreakdown: calculatePuzzleScoreBreakdown({
          maxPoints: def.maxPoints,
          hintsUsedCount: 0,
          isCorrect: true,
          alreadySolved: true,
        }),
        newlyUnlockedAchievements: [],
        feedback: "Puzzle already solved; points are only awarded once.",
        explanation: def.educationalExplanation,
        attemptCount: priorAttemptCount,
      },
    };
  }

  const prereqs = await getMissingPrerequisitesForPlayer(def, supabase, userId);
  if (prereqs.missingClueIds.length > 0) {
    return {
      ok: false,
      code: "REQUIRED_CLUES_MISSING",
      message: `Discover all required EchoSpace clues first (${prereqs.missingClueIds.length} remaining for this challenge).`,
      status: 409,
    };
  }

  if (prereqs.missingPrerequisitePuzzleIds.length > 0) {
    return {
      ok: false,
      code: "PREREQUISITE_PUZZLES_INCOMPLETE",
      message: "Complete previous puzzle stages before submitting this lock.",
      status: 409,
    };
  }

  const evaluation = def.validateAnswer(answer);
  let pointsAwarded = 0;
  let hintsCount = 0;

  if (evaluation.isCorrect) {
    const { data: hintsUsed } = await supabase
      .from("puzzle_hint_usages")
      .select("hint_index")
      .eq("user_id", userId)
      .eq("puzzle_id", def.id);

    hintsCount = (hintsUsed ?? []).length;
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

  const { missionScore, totalScore, newlyUnlockedAchievements } =
    await recalculateScoresAndAchievements(supabase, userId, def.missionId);

  const scoreBreakdown = calculatePuzzleScoreBreakdown({
    maxPoints: def.maxPoints,
    hintsUsedCount: hintsCount,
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
      totalScore,
      missionScore,
      scoreBreakdown,
      newlyUnlockedAchievements,
      feedback: evaluation.feedback,
      ...(evaluation.isCorrect
        ? { explanation: def.educationalExplanation }
        : {}),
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
