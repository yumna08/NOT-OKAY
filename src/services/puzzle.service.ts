import { and, eq, inArray, sql } from "drizzle-orm";
import { getMissionById } from "../features/echo/services/scenario.service";
import { classifyDatabaseError, getDb, type AppDatabase } from "../lib/db";
import {
  assertMissionAvailableTx,
  assertTrustedPlayerMutationTx,
  DomainMutationError,
  recalculatePlayerScoresAndAchievementsTx,
} from "../lib/db/game-mutations";
import { isValidUuid } from "../lib/db/profile-repository";
import {
  discoveredClues,
  playerProfiles,
  puzzleAttempts,
  puzzleCompletions,
  puzzleHintUsages,
} from "../lib/db/schema";
import {
  getServerPuzzleDefinition,
  type ServerPuzzleDefinition,
  toPublicPuzzle,
} from "../lib/scoring/puzzle-registry";
import {
  calculatePuzzlePoints,
  calculatePuzzleScoreBreakdown,
  CLUE_DISCOVERY_POINTS,
  MISSION_COMPLETION_BONUS,
} from "../lib/scoring/scoring.service";
import type {
  PublicPuzzle,
  PuzzleHintResponse,
  PuzzleSubmissionResult,
} from "../types/puzzle";
import {
  getMissionAccessMap,
  isMissionAccessibleForPlayer,
  type MissionAccessOptions,
  type MissionServiceResult,
} from "./mission.service";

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

async function getMissingPrerequisitePuzzlesNeon(
  def: ServerPuzzleDefinition,
  userId: string,
  dbOrTx: Pick<AppDatabase, "select">
): Promise<string[]> {
  if (def.prerequisitePuzzleIds.length === 0) {
    return [];
  }

  const completedRows = await dbOrTx
    .select({ puzzleId: puzzleCompletions.puzzleId })
    .from(puzzleCompletions)
    .where(
      and(
        eq(puzzleCompletions.userId, userId),
        eq(puzzleCompletions.missionId, def.missionId),
        inArray(puzzleCompletions.puzzleId, def.prerequisitePuzzleIds)
      )
    );

  const completedSet = new Set(completedRows.map((r) => r.puzzleId));
  return def.prerequisitePuzzleIds.filter((pid) => !completedSet.has(pid));
}

async function ensureRegisteredNonGuestPlayer(
  userId: string,
  options: MissionAccessOptions | undefined,
  db: AppDatabase
): Promise<MissionServiceResult<true>> {
  if (options?.isGuest === true) {
    return {
      ok: false,
      code: "GUEST_FORBIDDEN",
      message:
        "Guest accounts cannot access or submit registered-player puzzles.",
      status: 403,
    };
  }

  if (!isValidUuid(userId)) {
    return {
      ok: false,
      code: "GUEST_FORBIDDEN",
      message:
        "Guest accounts cannot access or submit registered-player puzzles.",
      status: 403,
    };
  }

  try {
    const rows = await db
      .select({ isGuest: playerProfiles.isGuest })
      .from(playerProfiles)
      .where(eq(playerProfiles.id, userId))
      .limit(1);

    const row = rows[0];
    if (!row || row.isGuest) {
      return {
        ok: false,
        code: "GUEST_FORBIDDEN",
        message:
          "Guest accounts cannot access or submit registered-player puzzles.",
        status: 403,
      };
    }

    return { ok: true, data: true };
  } catch {
    return {
      ok: false,
      code: "PLAYER_PROFILE_CHECK_FAILED",
      message: "Unable to verify player puzzle permissions.",
      status: 500,
    };
  }
}

async function ensureRequiredCluesDiscovered(
  userId: string,
  def: ServerPuzzleDefinition,
  db: AppDatabase
): Promise<MissionServiceResult<true>> {
  if (def.requiredClueIds.length === 0) {
    return { ok: true, data: true };
  }

  try {
    const clueRows = await db
      .select({ clueId: discoveredClues.clueId })
      .from(discoveredClues)
      .where(
        and(
          eq(discoveredClues.userId, userId),
          eq(discoveredClues.missionId, def.missionId),
          inArray(discoveredClues.clueId, def.requiredClueIds)
        )
      );

    const discoveredSet = new Set(clueRows.map((r) => r.clueId));
    const missingClues = def.requiredClueIds.filter(
      (clueId) => !discoveredSet.has(clueId)
    );

    if (missingClues.length > 0) {
      return {
        ok: false,
        code: "REQUIRED_CLUES_MISSING",
        message:
          "Discover all required investigation clues before accessing this puzzle.",
        status: 403,
      };
    }

    return { ok: true, data: true };
  } catch {
    return {
      ok: false,
      code: "CLUE_CHECK_FAILED",
      message: "Unable to verify required clues for this puzzle.",
      status: 500,
    };
  }
}

function validateAndNormalizePuzzleAnswer(
  def: ServerPuzzleDefinition,
  answer: string | string[]
): MissionServiceResult<string | string[]> {
  const validOptionIds = new Set(def.options.map((opt) => opt.id.toLowerCase()));

  if (def.questionType === "single_choice") {
    if (typeof answer !== "string") {
      return {
        ok: false,
        code: "INVALID_ANSWER_FORMAT",
        message: "Single-choice puzzles require exactly one selected option.",
        status: 400,
      };
    }
    const normalized = answer.trim().toLowerCase();
    if (!normalized || !validOptionIds.has(normalized)) {
      return {
        ok: false,
        code: "INVALID_OPTION",
        message: "Submitted option is not valid for this puzzle.",
        status: 400,
      };
    }
    return { ok: true, data: normalized };
  }

  if (def.questionType === "multi_select") {
    if (!Array.isArray(answer) || answer.length === 0) {
      return {
        ok: false,
        code: "INVALID_ANSWER_FORMAT",
        message:
          "Multi-select puzzles require a non-empty list of option IDs.",
        status: 400,
      };
    }
    const normalizedList: string[] = [];
    const seen = new Set<string>();
    for (const item of answer) {
      if (typeof item !== "string") {
        return {
          ok: false,
          code: "INVALID_ANSWER_FORMAT",
          message: "All selected options must be strings.",
          status: 400,
        };
      }
      const normalized = item.trim().toLowerCase();
      if (!normalized || !validOptionIds.has(normalized)) {
        return {
          ok: false,
          code: "INVALID_OPTION",
          message: `Option "${item}" is not valid for this puzzle.`,
          status: 400,
        };
      }
      if (!seen.has(normalized)) {
        seen.add(normalized);
        normalizedList.push(normalized);
      }
    }
    return { ok: true, data: normalizedList };
  }

  if (def.questionType === "match_pairs") {
    if (!Array.isArray(answer) || answer.length === 0) {
      return {
        ok: false,
        code: "INVALID_ANSWER_FORMAT",
        message: "Match-pairs puzzles require matched situation-action pairs.",
        status: 400,
      };
    }

    const validSituationIds = new Set(
      (def.matchItems ?? []).map((item) => item.id)
    );
    const normalizedPairs: string[] = [];
    const seenSituations = new Set<string>();

    for (const item of answer) {
      if (typeof item !== "string") {
        return {
          ok: false,
          code: "INVALID_ANSWER_FORMAT",
          message: "All match pairs must be formatted strings.",
          status: 400,
        };
      }
      const sep = item.indexOf("::");
      if (sep <= 0) {
        return {
          ok: false,
          code: "INVALID_ANSWER_FORMAT",
          message: "Each match entry must pair a situation and action.",
          status: 400,
        };
      }
      const sitId = item.slice(0, sep).trim();
      const actId = item.slice(sep + 2).trim();
      if (!validSituationIds.has(sitId) || !validOptionIds.has(actId.toLowerCase())) {
        return {
          ok: false,
          code: "INVALID_OPTION",
          message: `Match pair "${item}" contains an invalid situation or action.`,
          status: 400,
        };
      }
      if (!seenSituations.has(sitId)) {
        seenSituations.add(sitId);
        normalizedPairs.push(`${sitId}::${actId}`);
      }
    }

    return { ok: true, data: normalizedPairs };
  }

  if (typeof answer !== "string" || answer.trim().length === 0) {
    return {
      ok: false,
      code: "INVALID_ANSWER_FORMAT",
      message: "Text-match puzzles require a non-empty text answer.",
      status: 400,
    };
  }
  return { ok: true, data: answer.trim() };
}

export async function getPublicPuzzleForPlayer(
  puzzleId: string,
  userId: string,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<MissionServiceResult<PublicPuzzleWithStatus>> {
  const guestCheck = await ensureRegisteredNonGuestPlayer(userId, options, db);
  if (!guestCheck.ok) return guestCheck;

  const def = getServerPuzzleDefinition(puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      message: `Puzzle "${puzzleId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(userId, db);
  const access = isMissionAccessibleForPlayer(
    def.missionId,
    userId,
    progressMap,
    options
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const clueCheck = await ensureRequiredCluesDiscovered(userId, def, db);
  if (!clueCheck.ok) return clueCheck;

  try {
    const [completions, attempts, hints, missingPrerequisitePuzzleIds] =
      await Promise.all([
        db
          .select({ id: puzzleCompletions.id })
          .from(puzzleCompletions)
          .where(
            and(
              eq(puzzleCompletions.userId, userId),
              eq(puzzleCompletions.puzzleId, def.id)
            )
          )
          .limit(1),
        db
          .select({ id: puzzleAttempts.id })
          .from(puzzleAttempts)
          .where(
            and(
              eq(puzzleAttempts.userId, userId),
              eq(puzzleAttempts.puzzleId, def.id)
            )
          ),
        db
          .select({ hintIndex: puzzleHintUsages.hintIndex })
          .from(puzzleHintUsages)
          .where(
            and(
              eq(puzzleHintUsages.userId, userId),
              eq(puzzleHintUsages.puzzleId, def.id)
            )
          ),
        getMissingPrerequisitePuzzlesNeon(def, userId, db),
      ]);

    const usedHintIndices = hints
      .map((h) => h.hintIndex)
      .sort((a, b) => a - b);
    const revealedHints: Record<number, string> = {};
    for (const idx of usedHintIndices) {
      const hintText = def.hints[idx];
      if (typeof hintText === "string") {
        revealedHints[idx] = hintText;
      }
    }
    const solved = completions.length > 0;

    return {
      ok: true,
      data: {
        puzzle: toPublicPuzzle(def),
        alreadySolved: solved,
        attemptCount: attempts.length,
        usedHintIndices,
        revealedHints,
        missingClueIds: [],
        missingPrerequisitePuzzleIds,
        ...(solved ? { explanation: def.educationalExplanation } : {}),
      },
    };
  } catch (err) {
    classifyDatabaseError(err);
    return {
      ok: false,
      code: "PUZZLE_LOAD_FAILED",
      message: "Unable to load puzzle status.",
      status: 500,
    };
  }
}

export async function submitPuzzleAnswerForPlayer(
  puzzleId: string,
  userId: string,
  answer: string | string[],
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<MissionServiceResult<PuzzleSubmissionResult>> {
  const guestCheck = await ensureRegisteredNonGuestPlayer(userId, options, db);
  if (!guestCheck.ok) return guestCheck;

  const def = getServerPuzzleDefinition(puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      message: `Puzzle "${puzzleId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(userId, db);
  const access = isMissionAccessibleForPlayer(
    def.missionId,
    userId,
    progressMap,
    options
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const clueCheck = await ensureRequiredCluesDiscovered(userId, def, db);
  if (!clueCheck.ok) return clueCheck;

  const validated = validateAndNormalizePuzzleAnswer(def, answer);
  if (!validated.ok) return validated;

  const evaluation = def.validateAnswer(validated.data);
  const mission = getMissionById(def.missionId);
  const totalMissionClues = mission?.clues.length ?? 0;

  try {
    const txResult = await db.transaction(async (tx) => {
      await assertTrustedPlayerMutationTx(tx, userId);
      await assertMissionAvailableTx(tx, userId, def.missionId);

      const [existingCompletion] = await tx
        .select({ id: puzzleCompletions.id })
        .from(puzzleCompletions)
        .where(
          and(
            eq(puzzleCompletions.userId, userId),
            eq(puzzleCompletions.puzzleId, def.id)
          )
        )
        .limit(1);

      if (existingCompletion) {
        const [attemptCountRow] = await tx
          .select({ count: sql<number>`count(*)::integer` })
          .from(puzzleAttempts)
          .where(
            and(
              eq(puzzleAttempts.userId, userId),
              eq(puzzleAttempts.puzzleId, def.id)
            )
          );

        const scores = await recalculatePlayerScoresAndAchievementsTx(tx, {
          userId,
          missionId: def.missionId,
          totalMissionClues,
          cluePoints: CLUE_DISCOVERY_POINTS,
          completionBonus: MISSION_COMPLETION_BONUS,
        });

        return {
          alreadySolved: true as const,
          pointsAwarded: 0,
          hintsUsedCount: 0,
          missionScore: scores.missionScore,
          totalScore: scores.totalScore,
          newlyUnlockedAchievements: [] as Awaited<
            ReturnType<typeof recalculatePlayerScoresAndAchievementsTx>
          >["newlyUnlockedAchievements"],
          attemptCount: Number(attemptCountRow?.count ?? 0),
        };
      }

      const missingPrereqs = await getMissingPrerequisitePuzzlesNeon(
        def,
        userId,
        tx
      );
      if (missingPrereqs.length > 0) {
        throw new DomainMutationError(
          "PREREQUISITE_PUZZLES_INCOMPLETE",
          "Complete previous puzzle stages before submitting this lock.",
          409
        );
      }

      let pointsAwarded = 0;
      let hintsCount = 0;
      if (evaluation.isCorrect) {
        const [hintsCountRow] = await tx
          .select({ count: sql<number>`count(*)::integer` })
          .from(puzzleHintUsages)
          .where(
            and(
              eq(puzzleHintUsages.userId, userId),
              eq(puzzleHintUsages.puzzleId, def.id)
            )
          );
        hintsCount = Number(hintsCountRow?.count ?? 0);
        pointsAwarded = calculatePuzzlePoints(def.maxPoints, hintsCount);

        await tx
          .insert(puzzleCompletions)
          .values({
            userId,
            missionId: def.missionId,
            puzzleId: def.id,
            pointsAwarded,
          })
          .onConflictDoNothing({
            target: [puzzleCompletions.userId, puzzleCompletions.puzzleId],
          });
      }

      await tx.insert(puzzleAttempts).values({
        userId,
        missionId: def.missionId,
        puzzleId: def.id,
        submittedAnswer: validated.data,
        isCorrect: evaluation.isCorrect,
        pointsAwarded,
      });

      const [attemptCountRow] = await tx
        .select({ count: sql<number>`count(*)::integer` })
        .from(puzzleAttempts)
        .where(
          and(
            eq(puzzleAttempts.userId, userId),
            eq(puzzleAttempts.puzzleId, def.id)
          )
        );

      const scores = await recalculatePlayerScoresAndAchievementsTx(tx, {
        userId,
        missionId: def.missionId,
        totalMissionClues,
        cluePoints: CLUE_DISCOVERY_POINTS,
        completionBonus: MISSION_COMPLETION_BONUS,
      });

      return {
        alreadySolved: false as const,
        pointsAwarded,
        hintsUsedCount: hintsCount,
        missionScore: scores.missionScore,
        totalScore: scores.totalScore,
        newlyUnlockedAchievements: scores.newlyUnlockedAchievements,
        attemptCount: Number(attemptCountRow?.count ?? 0),
      };
    });

    if (txResult.alreadySolved) {
      return {
        ok: true,
        data: {
          puzzleId: def.id,
          missionId: def.missionId,
          isCorrect: true,
          alreadySolved: true,
          pointsAwarded: 0,
          totalScore: txResult.totalScore,
          missionScore: txResult.missionScore,
          scoreBreakdown: calculatePuzzleScoreBreakdown({
            maxPoints: def.maxPoints,
            hintsUsedCount: 0,
            isCorrect: true,
            alreadySolved: true,
          }),
          newlyUnlockedAchievements: [],
          feedback: "Puzzle already solved; points are only awarded once.",
          explanation: def.educationalExplanation,
          attemptCount: txResult.attemptCount,
        },
      };
    }

    return {
      ok: true,
      data: {
        puzzleId: def.id,
        missionId: def.missionId,
        isCorrect: evaluation.isCorrect,
        alreadySolved: false,
        pointsAwarded: txResult.pointsAwarded,
        totalScore: txResult.totalScore,
        missionScore: txResult.missionScore,
        scoreBreakdown: calculatePuzzleScoreBreakdown({
          maxPoints: def.maxPoints,
          hintsUsedCount: txResult.hintsUsedCount,
          isCorrect: evaluation.isCorrect,
          alreadySolved: false,
        }),
        newlyUnlockedAchievements: txResult.newlyUnlockedAchievements,
        feedback: evaluation.feedback,
        ...(evaluation.isCorrect
          ? { explanation: def.educationalExplanation }
          : {}),
        attemptCount: txResult.attemptCount,
      },
    };
  } catch (err) {
    if (err instanceof DomainMutationError) {
      return {
        ok: false,
        code: err.code,
        message: err.message,
        status: err.status,
      };
    }
    return {
      ok: false,
      code: "PUZZLE_SAVE_FAILED",
      message: "Failed to record puzzle submission.",
      status: 500,
    };
  }
}

export async function requestPuzzleHintForPlayer(
  puzzleId: string,
  userId: string,
  hintIndex: number,
  options?: MissionAccessOptions,
  db: AppDatabase = getDb()
): Promise<MissionServiceResult<PuzzleHintResponse>> {
  const guestCheck = await ensureRegisteredNonGuestPlayer(userId, options, db);
  if (!guestCheck.ok) return guestCheck;

  const def = getServerPuzzleDefinition(puzzleId);
  if (!def) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      message: `Puzzle "${puzzleId}" was not found.`,
      status: 404,
    };
  }

  const progressMap = await getMissionAccessMap(userId, db);
  const access = isMissionAccessibleForPlayer(
    def.missionId,
    userId,
    progressMap,
    options
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "Mission is locked.",
      status: 403,
    };
  }

  const clueCheck = await ensureRequiredCluesDiscovered(userId, def, db);
  if (!clueCheck.ok) return clueCheck;

  if (hintIndex < 0 || hintIndex >= def.hints.length) {
    return {
      ok: false,
      code: "INVALID_HINT_INDEX",
      message: `Hint index ${hintIndex} is unavailable for this puzzle.`,
      status: 400,
    };
  }

  try {
    const txResult = await db.transaction(async (tx) => {
      await assertTrustedPlayerMutationTx(tx, userId);
      await assertMissionAvailableTx(tx, userId, def.missionId);

      const inserted = await tx
        .insert(puzzleHintUsages)
        .values({
          userId,
          missionId: def.missionId,
          puzzleId: def.id,
          hintIndex,
        })
        .onConflictDoNothing({
          target: [
            puzzleHintUsages.userId,
            puzzleHintUsages.puzzleId,
            puzzleHintUsages.hintIndex,
          ],
        })
        .returning({ id: puzzleHintUsages.id });

      const [usedCountRow] = await tx
        .select({ count: sql<number>`count(*)::integer` })
        .from(puzzleHintUsages)
        .where(
          and(
            eq(puzzleHintUsages.userId, userId),
            eq(puzzleHintUsages.puzzleId, def.id)
          )
        );

      return {
        alreadyUsed: inserted.length === 0,
        usedCount: Number(usedCountRow?.count ?? 0),
      };
    });

    return {
      ok: true,
      data: {
        puzzleId: def.id,
        missionId: def.missionId,
        hintIndex,
        hint: def.hints[hintIndex]!,
        alreadyUsed: txResult.alreadyUsed,
        remainingHints: Math.max(0, def.hints.length - txResult.usedCount),
      },
    };
  } catch (err) {
    if (err instanceof DomainMutationError) {
      return {
        ok: false,
        code: err.code,
        message: err.message,
        status: err.status,
      };
    }
    return {
      ok: false,
      code: "HINT_SAVE_FAILED",
      message: "Failed to record hint request.",
      status: 500,
    };
  }
}
