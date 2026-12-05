"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Bot,
  CheckCircle2,
  ChevronDown,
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
  { level: 1, label: "Gentle" },
  { level: 2, label: "Guided" },
  { level: 3, label: "Concept" },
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
  const [hintsOpen, setHintsOpen] = useState(false);

  const nextHintIdx = Array.from({ length: hintCount }, (_, i) => i).find(
    (idx) => !usedHintIndices.includes(idx)
  );
  const revealedList = Object.entries(revealedHints)
    .map(([idx, text]) => ({ idx: Number(idx), text }))
    .sort((a, b) => a.idx - b.idx);

  const revealedAiLevels = ([1, 2, 3] as AiHintLevel[]).filter((lvl) =>
    Boolean(aiHints[lvl])
  );
  const hasHintsAvailable = !alreadySolved && (hintCount > 0 || Boolean(onRequestAiHint));
  const hasAnyRevealed = revealedList.length > 0 || revealedAiLevels.length > 0;

  const explanationToShow =
    submissionResult?.explanation ?? (alreadySolved ? savedExplanation : undefined);

  return (
    <div className="space-y-4">
      {hasHintsAvailable && (
        <div className="rounded-xl border border-[#63476A]/65 bg-[#160F1D]/85">
          <button
            type="button"
            onClick={() => setHintsOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 px-4 py-2.5 text-left text-xs text-[#D6A8C4] transition-colors hover:text-[#FBF7FA]"
          >
            <span className="inline-flex items-center gap-2 font-mono text-[11px] uppercase tracking-wider">
              <Lightbulb className="h-3.5 w-3.5 text-[#F3CCDE]" />
              Hint Boosters
              {hasAnyRevealed && (
                <span className="rounded bg-[#5B3765] px-1.5 py-0.5 text-[10px] text-[#FBF7FA]">
                  {revealedList.length + revealedAiLevels.length} active
                </span>
              )}
            </span>
            <ChevronDown
              className={`h-4 w-4 text-[#BA88AE] transition-transform ${
                hintsOpen ? "rotate-180" : ""
              }`}
            />
          </button>

          {(hintsOpen || hasAnyRevealed) && (
            <div className="space-y-3 border-t border-[#63476A]/50 p-4">
              <div className="flex flex-wrap items-center gap-2">
                {hintCount > 0 && nextHintIdx !== undefined && (
                  <button
                    type="button"
                    disabled={requestingHint}
                    onClick={() => onRequestHint(nextHintIdx)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/45 bg-amber-500/15 px-3 py-1.5 font-mono text-[11px] font-medium text-amber-200 transition-colors hover:bg-amber-500/25 disabled:opacity-50"
                  >
                    <Lightbulb className="h-3.5 w-3.5" />
                    {requestingHint
                      ? "Unlocking..."
                      : `Hint #${nextHintIdx + 1} (-10 XP)`}
                  </button>
                )}

                {onRequestAiHint &&
                  AI_HINT_BUTTONS.map((btn) => {
                    const loaded = Boolean(aiHints[btn.level]);
                    return (
                      <button
                        key={btn.level}
                        type="button"
                        disabled={requestingAiHint}
                        onClick={() => onRequestAiHint(btn.level)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-mono text-[11px] transition-colors disabled:opacity-50 ${
                          loaded
                            ? "border-[#D6A8C4]/65 bg-[#5B3765]/70 text-[#FBF7FA]"
                            : "border-[#63476A] bg-[#211629] text-[#D6A8C4] hover:border-[#BA88AE] hover:text-[#FBF7FA]"
                        }`}
                      >
                        <Bot className="h-3 w-3" />
                        {requestingAiHint ? "Loading..." : `AI ${btn.label}`}
                      </button>
                    );
                  })}
              </div>

              {aiHintError && (
                <p className="rounded-lg border border-amber-400/35 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                  {aiHintError}
                </p>
              )}

              {revealedList.length > 0 && (
                <ul className="space-y-2">
                  {revealedList.map((item) => (
                    <li
                      key={item.idx}
                      className="rounded-lg border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs leading-relaxed text-amber-100"
                    >
                      <strong className="text-amber-300">
                        Hint {item.idx + 1}:
                      </strong>{" "}
                      {item.text}
                    </li>
                  ))}
                </ul>
              )}

              {revealedAiLevels.length > 0 && (
                <ul className="space-y-2">
                  {revealedAiLevels.map((lvl) => {
                    const entry = aiHints[lvl]!;
                    return (
                      <li
                        key={lvl}
                        className="rounded-lg border border-[#9E6899]/45 bg-[#211629] px-3 py-2 text-xs leading-relaxed text-[#FBF7FA]"
                      >
                        <strong className="text-[#F3CCDE]">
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
              ? "border-emerald-400/45 bg-emerald-500/10 text-emerald-100"
              : "border-amber-400/45 bg-amber-500/10 text-amber-100"
          }`}
        >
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
                    ? "Lock Already Cleared"
                    : `Lock Cracked! +${submissionResult.pointsAwarded} XP`
                  : "Not Quite — Adjust & Retry"}
              </p>
              <p className="mt-1 text-sm leading-relaxed">
                {submissionResult.feedback}
              </p>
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
        <div className="rounded-2xl border border-[#D6A8C4]/45 bg-[#2D1D35]/80 p-4 sm:p-5">
          <p className="flex items-center gap-1.5 font-mono text-[11px] font-semibold uppercase tracking-wider text-[#F3CCDE]">
            <Sparkles className="h-3.5 w-3.5" />
            Case Takeaway
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-[#FBF7FA]/90">
            {explanationToShow}
          </p>

          <div className="mt-4 flex flex-wrap items-center gap-3">
            {hasNextStage && (
              <button
                type="button"
                onClick={onContinueNext}
                className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4]/50 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-[#FBF7FA] transition-opacity hover:opacity-95"
              >
                <span>Next Lock</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            )}

            {allPuzzlesSolved && (
              <button
                type="button"
                disabled={completingMission}
                onClick={onCompleteMission}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 font-mono text-xs font-semibold uppercase tracking-wider text-slate-950 transition-colors hover:bg-emerald-400 disabled:opacity-60"
              >
                <span>
                  {completingMission
                    ? "Unlocking Summary..."
                    : "Claim Mission Summary"}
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
