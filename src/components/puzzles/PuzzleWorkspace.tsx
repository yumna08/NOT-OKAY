"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Circle,
  HelpCircle,
  Lightbulb,
  Lock,
  Radar,
  Send,
  Sparkles,
} from "lucide-react";
import type { ApiResponse } from "@/types/api";
import type { PublicClueLead } from "@/types/investigation";
import type {
  PuzzleHintResponse,
  PuzzleSubmissionResult,
} from "@/types/puzzle";
import type { PublicPuzzleWithStatus } from "@/services/puzzle.service";

export interface PuzzleCardEntry {
  puzzleId: string;
  data: PublicPuzzleWithStatus | null;
  blockedCode: string | null;
  blockedMessage: string | null;
}

interface MissionCompleteData {
  missionId: string;
  alreadyCompleted: boolean;
  bonusAwarded: number;
  missionScore: number;
  totalScore: number;
  unlockedNextMissionId: string | null;
}

export function PuzzleWorkspace({
  missionId,
  missionTitle,
  missionStatus,
  discoveredCluesCount,
  totalCluesCount,
  clueLeads,
  discoveredClueIds,
  entries,
  initialTotalScore,
}: {
  missionId: string;
  missionTitle: string;
  missionStatus: string;
  discoveredCluesCount: number;
  totalCluesCount: number;
  clueLeads: readonly PublicClueLead[];
  discoveredClueIds: string[];
  entries: PuzzleCardEntry[];
  initialTotalScore: number;
}) {
  const router = useRouter();
  const discoveredSet = new Set(discoveredClueIds);

  const [answers, setAnswers] = useState<Record<string, string | string[]>>({});
  const [submittingId, setSubmittingId] = useState<string | null>(null);
  const [hintLoadingId, setHintLoadingId] = useState<string | null>(null);
  const [results, setResults] = useState<
    Record<string, PuzzleSubmissionResult>
  >({});
  const [hintsByPuzzle, setHintsByPuzzle] = useState<
    Record<string, Array<{ index: number; text: string }>>
  >({});
  const [usedHintCounts, setUsedHintCounts] = useState<Record<string, number>>(
    () =>
      Object.fromEntries(
        entries.map((e) => [e.puzzleId, e.data?.usedHintIndices.length ?? 0])
      )
  );
  const [solvedMap, setSolvedMap] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      entries.map((e) => [e.puzzleId, Boolean(e.data?.alreadySolved)])
    )
  );
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [totalScore, setTotalScore] = useState<number>(initialTotalScore);

  const [completing, setCompleting] = useState(false);
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [completionResult, setCompletionResult] =
    useState<MissionCompleteData | null>(null);

  const allCluesCollected =
    totalCluesCount > 0 && discoveredCluesCount >= totalCluesCount;
  const allPuzzlesSolved =
    entries.length > 0 && entries.every((e) => solvedMap[e.puzzleId]);
  const evidencePct =
    totalCluesCount > 0
      ? Math.min(100, Math.round((discoveredCluesCount / totalCluesCount) * 100))
      : 0;

  function toggleMultiOption(puzzleId: string, optionId: string) {
    setAnswers((prev) => {
      const current = Array.isArray(prev[puzzleId]) ? prev[puzzleId] : [];
      const exists = current.includes(optionId);
      return {
        ...prev,
        [puzzleId]: exists
          ? current.filter((id) => id !== optionId)
          : [...current, optionId],
      };
    });
  }

  async function handleHintRequest(puzzleId: string, hintIndex: number) {
    setHintLoadingId(puzzleId);
    setErrors((prev) => {
      const next = { ...prev };
      delete next[puzzleId];
      return next;
    });

    try {
      const res = await fetch(`/api/puzzles/${puzzleId}/hint`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ hintIndex }),
      });
      const json = (await res.json()) as ApiResponse<PuzzleHintResponse>;
      if (!res.ok || json.error || !json.data) {
        setErrors((prev) => ({
          ...prev,
          [puzzleId]: json.error?.message ?? "Unable to load hint.",
        }));
        setHintLoadingId(null);
        return;
      }

      const hintPayload = json.data;
      setHintsByPuzzle((prev) => {
        const list = prev[puzzleId] ?? [];
        if (list.some((item) => item.index === hintPayload.hintIndex)) {
          return prev;
        }
        return {
          ...prev,
          [puzzleId]: [
            ...list,
            { index: hintPayload.hintIndex, text: hintPayload.hint },
          ].sort((a, b) => a.index - b.index),
        };
      });
      if (!hintPayload.alreadyUsed) {
        setUsedHintCounts((prev) => ({
          ...prev,
          [puzzleId]: (prev[puzzleId] ?? 0) + 1,
        }));
      }
      setHintLoadingId(null);
    } catch {
      setErrors((prev) => ({
        ...prev,
        [puzzleId]: "Network error retrieving hint.",
      }));
      setHintLoadingId(null);
    }
  }

  async function handleSubmitPuzzle(
    puzzleId: string,
    questionType: "single_choice" | "multi_select" | "text_match" | "match_pairs"
  ) {
    const chosen = answers[puzzleId];
    const expectsArray =
      questionType === "multi_select" || questionType === "match_pairs";
    if (expectsArray && (!Array.isArray(chosen) || chosen.length === 0)) {
      setErrors((prev) => ({
        ...prev,
        [puzzleId]: "Select at least one option before submitting.",
      }));
      return;
    }
    if (
      !expectsArray &&
      (typeof chosen !== "string" || chosen.trim().length === 0)
    ) {
      setErrors((prev) => ({
        ...prev,
        [puzzleId]: "Provide an answer before submitting.",
      }));
      return;
    }

    setSubmittingId(puzzleId);
    setErrors((prev) => {
      const next = { ...prev };
      delete next[puzzleId];
      return next;
    });

    try {
      const res = await fetch(`/api/puzzles/${puzzleId}/submit`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ answer: chosen }),
      });
      const json = (await res.json()) as ApiResponse<PuzzleSubmissionResult>;

      if (!res.ok || json.error || !json.data) {
        setErrors((prev) => ({
          ...prev,
          [puzzleId]: json.error?.message ?? "Unable to submit puzzle answer.",
        }));
        setSubmittingId(null);
        return;
      }

      const payload = json.data;
      setResults((prev) => ({ ...prev, [puzzleId]: payload }));
      setTotalScore(payload.totalScore);
      if (payload.isCorrect) {
        setSolvedMap((prev) => ({ ...prev, [puzzleId]: true }));
      }
      setSubmittingId(null);
    } catch {
      setErrors((prev) => ({
        ...prev,
        [puzzleId]: "Network error submitting puzzle answer.",
      }));
      setSubmittingId(null);
    }
  }

  async function handleCompleteMission() {
    setCompleting(true);
    setCompleteError(null);

    try {
      const res = await fetch(`/api/missions/${missionId}/complete`, {
        method: "POST",
      });
      const json = (await res.json()) as ApiResponse<MissionCompleteData>;
      if (!res.ok || json.error || !json.data) {
        setCompleteError(
          json.error?.message ?? "Unable to complete mission right now."
        );
        setCompleting(false);
        return;
      }
      setCompletionResult(json.data);
      setTotalScore(json.data.totalScore);
      router.refresh();
      setCompleting(false);
    } catch {
      setCompleteError("Network error completing mission.");
      setCompleting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Investigation Readiness Summary */}
      <div className="rounded-3xl border border-[#EADCE7] bg-white p-5 shadow-xs sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
              {missionId} &middot; {missionTitle}
            </p>
            <h2 className="text-lg font-bold text-[#5B3765]">
              Evidence &amp; Verification Progress
            </h2>
            <p className="text-xs text-[#817382]">
              Clues discovered:{" "}
              <strong className="text-[#38263D]">
                {discoveredCluesCount} / {totalCluesCount}
              </strong>{" "}
              &middot; Total Verified Score:{" "}
              <strong className="text-[#5B3765]">{totalScore} pts</strong>
            </p>
          </div>

          <Link
            href={`/play/${missionId}/simulation`}
            className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-4 py-2 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]"
          >
            <Radar className="h-3.5 w-3.5" />
            Return to Simulation
          </Link>
        </div>

        <div className="mt-4 h-2 overflow-hidden rounded-full bg-[#F7EDF3]">
          <div
            className="h-full rounded-full bg-[#5B3765] transition-all"
            style={{ width: `${evidencePct}%` }}
          />
        </div>
      </div>

      {/* Puzzle Cards */}
      {entries.map((entry, entryIdx) => {
        if (!entry.data) {
          return (
            <section
              key={entry.puzzleId}
              className="rounded-3xl border border-[#D6A8C4] bg-white p-6 shadow-xs sm:p-8"
            >
              <div className="flex items-start gap-3">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-[#F3CCDE]/70 text-[#5B3765]">
                  <Lock className="h-5 w-5" />
                </span>
                <div className="space-y-2">
                  <h3 className="text-lg font-bold text-[#5B3765]">
                    Verification Puzzle Locked
                  </h3>
                  <p className="text-sm text-[#817382]">
                    {entry.blockedMessage ??
                      "Discover all required simulation clues first to unlock this puzzle."}
                  </p>
                </div>
              </div>

              <div className="mt-5 rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                  Not Okay Clue Checklist ({discoveredCluesCount} /{" "}
                  {totalCluesCount} collected)
                </p>
                <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                  {clueLeads.map((lead) => {
                    const found = discoveredSet.has(lead.id);
                    return (
                      <li
                        key={lead.id}
                        className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs ${
                          found
                            ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                            : "border-[#EADCE7] bg-white text-[#38263D]"
                        }`}
                      >
                        <span className="inline-flex min-w-0 items-center gap-2 font-medium">
                          {found ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <Circle className="h-3.5 w-3.5 shrink-0 text-[#BA88AE]" />
                          )}
                          <span className="truncate">{lead.title}</span>
                        </span>
                        <span className="shrink-0 text-[10px] font-semibold uppercase">
                          {found ? "Collected" : lead.sourceType}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>

              <div className="mt-5">
                <Link
                  href={`/play/${missionId}/simulation`}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#9E6899]"
                >
                  Investigate Clues in Simulation
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </section>
          );
        }

        const { puzzle, alreadySolved, attemptCount, usedHintIndices } =
          entry.data;
        const solved = Boolean(solvedMap[puzzle.id] || alreadySolved);
        const submitResult = results[puzzle.id];
        const revealedHints = hintsByPuzzle[puzzle.id] ?? [];
        const usedCount = usedHintCounts[puzzle.id] ?? usedHintIndices.length;
        const nextUnusedIndex = Array.from(
          { length: puzzle.hintCount },
          (_, i) => i
        ).find(
          (i) =>
            !usedHintIndices.includes(i) &&
            !revealedHints.some((h) => h.index === i)
        );
        const errorMsg = errors[puzzle.id];
        const selectedVal = answers[puzzle.id];
        const multiCount = Array.isArray(selectedVal) ? selectedVal.length : 0;

        return (
          <section
            key={puzzle.id}
            className="rounded-3xl border border-[#EADCE7] bg-white p-6 shadow-xs sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[#5B3765] px-2.5 py-0.5 text-[11px] font-bold text-white">
                    Puzzle {entryIdx + 1}
                  </span>
                  <span className="rounded-full bg-[#F3CCDE]/70 px-3 py-0.5 text-xs font-semibold text-[#5B3765]">
                    {puzzle.questionType === "multi_select"
                      ? "Select all that apply"
                      : puzzle.questionType === "single_choice"
                        ? "Single choice"
                        : "Written response"}
                  </span>
                  {puzzle.questionType === "multi_select" && (
                    <span className="text-xs font-semibold text-[#9E6899]">
                      {multiCount} selected
                    </span>
                  )}
                  <span className="text-xs text-[#817382]">
                    Up to {puzzle.maxPoints} pts &middot;{" "}
                    {submitResult?.attemptCount ?? attemptCount} attempts
                  </span>
                </div>
                <h3 className="mt-2.5 text-xl font-bold text-[#5B3765]">
                  {puzzle.title}
                </h3>
              </div>

              {solved && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#38263D]">
              {puzzle.prompt}
            </p>

            {/* Answer Controls */}
            <div className="mt-5 space-y-2.5">
              {puzzle.questionType === "text_match" ? (
                <input
                  type="text"
                  value={typeof selectedVal === "string" ? selectedVal : ""}
                  onChange={(e) =>
                    setAnswers((prev) => ({
                      ...prev,
                      [puzzle.id]: e.target.value,
                    }))
                  }
                  placeholder="Type your response..."
                  className="w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-4 py-3 text-sm text-[#38263D] focus:border-[#9E6899] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F3CCDE]"
                />
              ) : (
                puzzle.options.map((opt, optIdx) => {
                  const isMulti = puzzle.questionType === "multi_select";
                  const isChecked = isMulti
                    ? Array.isArray(selectedVal) &&
                      selectedVal.includes(opt.id)
                    : selectedVal === opt.id;
                  const letter = String.fromCharCode(65 + optIdx);

                  return (
                    <label
                      key={opt.id}
                      className={`flex cursor-pointer items-start gap-3 rounded-2xl border p-4 text-sm transition-colors ${
                        isChecked
                          ? "border-[#5B3765] bg-[#F3CCDE]/35 text-[#38263D]"
                          : "border-[#EADCE7] bg-[#FBF7FA] text-[#38263D] hover:bg-[#F7EDF3]"
                      }`}
                    >
                      <input
                        type={isMulti ? "checkbox" : "radio"}
                        name={`puzzle-${puzzle.id}`}
                        checked={isChecked}
                        onChange={() => {
                          if (isMulti) {
                            toggleMultiOption(puzzle.id, opt.id);
                          } else {
                            setAnswers((prev) => ({
                              ...prev,
                              [puzzle.id]: opt.id,
                            }));
                          }
                        }}
                        className="mt-1 h-4 w-4 accent-[#5B3765]"
                      />
                      <span
                        className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[11px] font-bold ${
                          isChecked
                            ? "bg-[#5B3765] text-white"
                            : "bg-[#EADCE7] text-[#5B3765]"
                        }`}
                      >
                        {letter}
                      </span>
                      <span className="leading-relaxed">{opt.label}</span>
                    </label>
                  );
                })
              )}
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
                <span>{errorMsg}</span>
              </div>
            )}

            {submitResult && (
              <div
                role="status"
                className={`mt-4 rounded-2xl border p-4 text-xs ${
                  submitResult.isCorrect
                    ? "border-emerald-200 bg-emerald-50 text-emerald-900"
                    : "border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                <p className="font-semibold">
                  {submitResult.isCorrect
                    ? submitResult.alreadySolved
                      ? "Already Verified"
                      : `Verified! +${submitResult.pointsAwarded} pts`
                    : "Review clues and try again"}
                </p>
                <p className="mt-1 leading-relaxed">{submitResult.feedback}</p>
              </div>
            )}

            {/* Hints Area */}
            <div className="mt-5 rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#5B3765]">
                  <Lightbulb className="h-4 w-4 text-[#9E6899]" />
                  Guided Hints ({usedCount} / {puzzle.hintCount} used)
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {usedHintIndices.map((idx) => (
                    <button
                      key={idx}
                      type="button"
                      disabled={hintLoadingId === puzzle.id}
                      onClick={() => handleHintRequest(puzzle.id, idx)}
                      className="rounded-lg border border-[#D6A8C4] bg-white px-2.5 py-1 text-[11px] font-medium text-[#5B3765] hover:bg-[#F7EDF3]"
                    >
                      View Hint {idx + 1}
                    </button>
                  ))}

                  {nextUnusedIndex !== undefined && (
                    <button
                      type="button"
                      disabled={hintLoadingId === puzzle.id}
                      onClick={() =>
                        handleHintRequest(puzzle.id, nextUnusedIndex)
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-[#D6A8C4] bg-white px-3 py-1.5 text-xs font-semibold text-[#5B3765] hover:bg-[#F3CCDE]/50 disabled:opacity-60"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-[#9E6899]" />
                      {hintLoadingId === puzzle.id
                        ? "Loading hint..."
                        : `Use Hint ${nextUnusedIndex + 1} (-10 pts)`}
                    </button>
                  )}
                </div>
              </div>

              {revealedHints.length > 0 && (
                <ul className="mt-3 space-y-2">
                  {revealedHints.map((h) => (
                    <li
                      key={h.index}
                      className="rounded-xl border border-[#EADCE7] bg-white px-3.5 py-2.5 text-xs text-[#38263D]"
                    >
                      <strong className="text-[#5B3765]">
                        Hint {h.index + 1}:
                      </strong>{" "}
                      {h.text}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                disabled={submittingId === puzzle.id}
                onClick={() =>
                  handleSubmitPuzzle(puzzle.id, puzzle.questionType)
                }
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E6899] disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                {submittingId === puzzle.id
                  ? "Verifying..."
                  : solved
                    ? "Re-submit Verification"
                    : "Submit Answer"}
              </button>
            </div>
          </section>
        );
      })}

      {/* Mission Completion Section */}
      <section className="rounded-3xl border border-[#D6A8C4] bg-[#F7EDF3] p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#5B3765]">
              <Sparkles className="h-4 w-4 text-[#9E6899]" />
              Finalize Mission
            </div>
            <h3 className="text-lg font-bold text-[#38263D]">
              {missionStatus === "completed" || completionResult
                ? "Mission Completed"
                : allCluesCollected && allPuzzlesSolved
                  ? "Ready to Complete Mission"
                  : "Requirements for Mission Completion"}
            </h3>
            <p className="text-xs text-[#817382]">
              Collect all {totalCluesCount} clues ({discoveredCluesCount}{" "}
              collected) and verify all mission puzzles to claim completion
              bonus points and unlock the next case.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {missionStatus === "completed" || completionResult ? (
              <Link
                href={`/play/${missionId}/results`}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-xs font-semibold text-white hover:bg-[#9E6899]"
              >
                View Mission Results
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            ) : (
              <button
                type="button"
                disabled={completing}
                onClick={handleCompleteMission}
                className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E6899] disabled:opacity-60"
              >
                {completing ? "Completing..." : "Complete Mission"}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {completeError && (
          <div
            role="alert"
            className="mt-4 flex items-start gap-2 rounded-2xl border border-rose-200 bg-white p-3 text-xs text-rose-800"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
            <span>{completeError}</span>
          </div>
        )}

        {completionResult && (
          <div className="mt-4 rounded-2xl border border-emerald-200 bg-white p-4 text-xs text-emerald-900">
            <p className="font-semibold">
              Mission completed! Mission score: {completionResult.missionScore}{" "}
              pts &middot; Total score: {completionResult.totalScore} pts
              {completionResult.unlockedNextMissionId
                ? ` · Unlocked ${completionResult.unlockedNextMissionId}!`
                : ""}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
