"use client";

import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  Lightbulb,
  Sparkles,
} from "lucide-react";
import type { AiHintLevel, AiHintResponse } from "@/types/ai";
import type { PuzzleSubmissionResult } from "@/types/puzzle";
import { AchievementUnlockBanner } from "../progression/AchievementBadges";

interface PuzzleFeedbackProps {
  hintCount: number;
  usedHintIndices: readonly number[];
  revealedHints: Readonly<Record<number, string>>;
  requestingHint: boolean;
  aiHints?: Partial<Record<AiHintLevel, AiHintResponse>>;
  requestingAiHint?: boolean;
  aiHintError?: string | null;
  submissionResult: PuzzleSubmissionResult | null;
  submitError: string | null;
  alreadySolved: boolean;
  savedExplanation?: string;
  hasNextStage: boolean;
  allPuzzlesSolved: boolean;
  completingMission: boolean;
  onRequestHint: (hintIndex: number) => void;
  onRequestAiHint?: (level: AiHintLevel) => void;
  onContinueNext: () => void;
  onCompleteMission: () => void;
}

const AI_HINT_BUTTONS: ReadonlyArray<{ level: AiHintLevel; label: string }> = [
  { level: 1, label: "Level 1: Gentle" },
  { level: 2, label: "Level 2: Guided" },
  { level: 3, label: "Level 3: Concept" },
];

export function PuzzleFeedback({
  hintCount,
  usedHintIndices,
  revealedHints,
  requestingHint,
  aiHints = {},
  requestingAiHint = false,
  aiHintError = null,
  submissionResult,
  submitError,
  alreadySolved,
  savedExplanation,
  hasNextStage,
  allPuzzlesSolved,
  completingMission,
  onRequestHint,
  onRequestAiHint,
  onContinueNext,
  onCompleteMission,
}: PuzzleFeedbackProps) {
  const nextHintIdx = Array.from({ length: hintCount }, (_, i) => i).find(
    (idx) => !usedHintIndices.includes(idx)
  );
  const revealedList = Object.entries(revealedHints)
    .map(([idx, text]) => ({ idx: Number(idx), text }))
    .sort((a, b) => a.idx - b.idx);

  const explanationToShow =
    submissionResult?.explanation ?? (alreadySolved ? savedExplanation : undefined);

  return (
    <div className="space-y-4">
      {hintCount > 0 && !alreadySolved && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Lightbulb className="h-4 w-4 text-amber-300" />
              <span>
                Need an investigative hint? ({revealedList.length}/{hintCount}{" "}
                revealed · -10 pts per hint used)
              </span>
            </div>

            {nextHintIdx !== undefined && (
              <button
                type="button"
                disabled={requestingHint}
                onClick={() => onRequestHint(nextHintIdx)}
                className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-xs font-medium text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-400"
              >
                {requestingHint
                  ? "Revealing Hint..."
                  : `Reveal Hint #${nextHintIdx + 1}`}
              </button>
            )}
          </div>

          {revealedList.length > 0 && (
            <ul className="mt-3 space-y-2 border-t border-slate-800/80 pt-3">
              {revealedList.map((item) => (
                <li
                  key={item.idx}
                  className="rounded-lg border border-amber-500/20 bg-amber-500/5 px-3 py-2 text-xs leading-relaxed text-amber-100"
                >
                  <strong className="text-amber-300">
                    Hint {item.idx + 1}:
                  </strong>{" "}
                  {item.text}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {onRequestAiHint && !alreadySolved && (
        <div className="rounded-xl border border-sky-500/30 bg-sky-500/5 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs text-slate-200">
              <Bot className="h-4 w-4 text-sky-400" />
              <span>
                <strong className="text-white">AI Smart Learning Hint</strong>{" "}
                <span className="text-sky-200/80">
                  (Educational guidance only · No score penalty)
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {AI_HINT_BUTTONS.map((btn) => {
                const loaded = Boolean(aiHints[btn.level]);
                return (
                  <button
                    key={btn.level}
                    type="button"
                    disabled={requestingAiHint}
                    onClick={() => onRequestAiHint(btn.level)}
                    className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-colors disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400 ${
                      loaded
                        ? "border-sky-400/60 bg-sky-500/20 text-sky-100"
                        : "border-slate-700 bg-slate-900/90 text-slate-300 hover:border-sky-500/45 hover:text-white"
                    }`}
                  >
                    {requestingAiHint ? "Loading..." : btn.label}
                  </button>
                );
              })}
            </div>
          </div>

          {aiHintError && (
            <p className="mt-2.5 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
              {aiHintError}
            </p>
          )}

          {([1, 2, 3] as AiHintLevel[]).some((lvl) => aiHints[lvl]) && (
            <ul className="mt-3 space-y-2 border-t border-sky-500/20 pt-3">
              {([1, 2, 3] as AiHintLevel[])
                .filter((lvl) => Boolean(aiHints[lvl]))
                .map((lvl) => {
                  const entry = aiHints[lvl]!;
                  return (
                    <li
                      key={lvl}
                      className="rounded-lg border border-sky-500/25 bg-slate-950/75 px-3 py-2 text-xs leading-relaxed text-slate-200"
                    >
                      <strong className="text-sky-300">
                        AI {entry.levelLabel}:
                      </strong>{" "}
                      {entry.hint}
                    </li>
                  );
                })}
            </ul>
          )}
        </div>
      )}

      {submitError && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-100"
        >
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-300" />
          <p className="leading-relaxed">{submitError}</p>
        </div>
      )}

      {submissionResult && (
        <div
          role="status"
          aria-live="polite"
          className={`rounded-2xl border p-4 sm:p-5 ${
            submissionResult.isCorrect
              ? "border-emerald-500/45 bg-emerald-500/10 text-emerald-100"
              : "border-amber-500/45 bg-amber-500/10 text-amber-100"
          }`}
        >
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex items-start gap-3">
              {submissionResult.isCorrect ? (
                <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
              ) : (
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              )}
              <div>
                <p className="text-sm font-semibold text-white">
                  {submissionResult.isCorrect
                    ? submissionResult.alreadySolved
                      ? "Challenge Previously Cleared"
                      : `Challenge Cleared! +${submissionResult.pointsAwarded} pts`
                    : "Not Verified Yet — Try Again"}
                </p>
                <p className="mt-1 text-sm leading-relaxed">
                  {submissionResult.feedback}
                </p>
                {submissionResult.scoreBreakdown &&
                  submissionResult.isCorrect &&
                  !submissionResult.alreadySolved && (
                    <p className="mt-2 inline-flex flex-wrap items-center gap-2 rounded-lg border border-emerald-500/25 bg-slate-950/60 px-2.5 py-1 text-[11px] text-emerald-200">
                      <span>
                        Base: {submissionResult.scoreBreakdown.maxPoints} pts
                      </span>
                      {submissionResult.scoreBreakdown.hintPenaltyTotal > 0 && (
                        <span>
                          − {submissionResult.scoreBreakdown.hintPenaltyTotal}{" "}
                          pts ({submissionResult.scoreBreakdown.hintsUsedCount}{" "}
                          hint
                          {submissionResult.scoreBreakdown.hintsUsedCount === 1
                            ? ""
                            : "s"}
                          )
                        </span>
                      )}
                      <strong className="text-white">
                        = +{submissionResult.scoreBreakdown.pointsAwarded} pts
                      </strong>
                    </p>
                  )}
              </div>
            </div>
          </div>
        </div>
      )}

      {submissionResult?.newlyUnlockedAchievements &&
        submissionResult.newlyUnlockedAchievements.length > 0 && (
          <AchievementUnlockBanner
            achievements={submissionResult.newlyUnlockedAchievements}
          />
        )}

      {alreadySolved && explanationToShow && (
        <div className="rounded-2xl border border-sky-500/35 bg-sky-500/10 p-4 sm:p-5">
          <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-sky-300">
            <Sparkles className="h-3.5 w-3.5" />
            Digital Safety Takeaway
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
            {explanationToShow}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {hasNextStage && (
              <button
                type="button"
                onClick={onContinueNext}
                className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
              >
                <span>Continue to Next Puzzle</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {allPuzzlesSolved && (
              <button
                type="button"
                disabled={completingMission}
                onClick={onCompleteMission}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                <span>
                  {completingMission
                    ? "Finalizing Mission..."
                    : "Complete Mission & Unlock Next Room"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
