"use client";

import { useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  Bot,
  CheckCircle2,
  Home,
  Lock,
  Radar,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import type { AiReflectionResponse } from "@/types/ai";
import { AchievementUnlockBanner } from "../progression/AchievementBadges";
import { ProgressionDrawerButton } from "../progression/ProgressionModal";
import type { MissionCompletionSummary } from "./types";

interface MissionCompleteScreenProps {
  summary: MissionCompletionSummary;
  educationalObjective: string;
  nextMissionTitle?: string | null;
  onReviewPuzzles: () => void;
}

export function MissionCompleteScreen({
  summary,
  educationalObjective,
  nextMissionTitle,
  onReviewPuzzles,
}: MissionCompleteScreenProps) {
  const [aiReflection, setAiReflection] = useState<AiReflectionResponse | null>(
    null
  );
  const [loadingReflection, setLoadingReflection] = useState(false);
  const [reflectionError, setReflectionError] = useState<string | null>(null);

  const handleGenerateReflection = async () => {
    if (loadingReflection) return;
    setLoadingReflection(true);
    setReflectionError(null);

    try {
      const res = await fetch("/api/ai/reflection", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ missionId: summary.missionId }),
      });
      const json = (await res.json()) as {
        data?: AiReflectionResponse;
        error?: { code: string; message: string };
      };
      if (!res.ok || !json.data) {
        setReflectionError(
          json.error?.message ??
            "AI learning reflection is unavailable right now. Review your verified takeaways above."
        );
        return;
      }
      setAiReflection(json.data);
    } catch {
      setReflectionError("Unable to reach AI learning reflection service.");
    } finally {
      setLoadingReflection(false);
    }
  };

  return (
    <section
      aria-labelledby="mission-complete-heading"
      className="space-y-6 rounded-2xl border border-emerald-500/40 bg-slate-900/85 p-6 shadow-2xl sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-6">
        <div className="flex items-start gap-4">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl border border-emerald-400/40 bg-emerald-500/15 text-emerald-300">
            <Award className="h-6 w-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-300">
              {summary.isGuestPreview
                ? "Guest Mode Mission Simulation Complete"
                : "CTRL+HER Mission Complete"}
            </p>
            <h2
              id="mission-complete-heading"
              className="mt-1 text-2xl font-bold text-white"
            >
              {summary.missionTitle}
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-300">
              {educationalObjective}
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-xs font-semibold text-emerald-200">
          <CheckCircle2 className="h-4 w-4" />
          {summary.alreadyCompleted ? "Previously Completed" : "Mission Cleared"}
        </span>
      </div>

      {summary.newlyUnlockedAchievements &&
        summary.newlyUnlockedAchievements.length > 0 && (
          <AchievementUnlockBanner
            achievements={summary.newlyUnlockedAchievements}
          />
        )}

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Trophy className="h-3.5 w-3.5 text-amber-300" />
            {summary.isGuestPreview ? "Preview Score" : "Mission Score"}
          </p>
          <p className="mt-1.5 text-2xl font-bold text-white">
            {summary.missionScore} pts
          </p>
          {!summary.isGuestPreview && summary.bonusAwarded > 0 && (
            <p className="mt-0.5 text-[11px] text-emerald-300">
              Includes +{summary.bonusAwarded} completion bonus
            </p>
          )}
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Award className="h-3.5 w-3.5 text-violet-300" />
            Total Player Score
          </p>
          <p className="mt-1.5 text-2xl font-bold text-white">
            {summary.isGuestPreview ? "Guest Only" : `${summary.totalScore} pts`}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            {summary.isGuestPreview
              ? "Sign in to save account score"
              : "Verified server-side total"}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-sky-300" />
            Puzzles Completed
          </p>
          <p className="mt-1.5 text-2xl font-bold text-white">
            {summary.puzzlesCompletedCount} / {summary.totalPuzzlesCount}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-4">
          <p className="flex items-center gap-1.5 text-xs text-slate-400">
            <Radar className="h-3.5 w-3.5 text-emerald-300" />
            Clues Discovered
          </p>
          <p className="mt-1.5 text-2xl font-bold text-white">
            {summary.cluesDiscoveredCount} / {summary.totalCluesCount}
          </p>
        </div>
      </div>

      {summary.scoreBreakdown && (
        <div className="rounded-xl border border-slate-800 bg-slate-950/75 p-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Score Breakdown ({summary.missionTitle})
          </p>
          <dl className="mt-3 grid gap-2 text-xs sm:grid-cols-4">
            <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 px-3 py-2">
              <dt className="text-slate-400">EchoSpace Clues</dt>
              <dd className="mt-0.5 font-semibold text-white">
                +{summary.scoreBreakdown.cluePoints} pts
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 px-3 py-2">
              <dt className="text-slate-400">CTRL+HER Puzzles</dt>
              <dd className="mt-0.5 font-semibold text-white">
                +{summary.scoreBreakdown.puzzlePoints} pts
              </dd>
            </div>
            <div className="rounded-lg border border-slate-800/80 bg-slate-900/70 px-3 py-2">
              <dt className="text-slate-400">Completion Bonus</dt>
              <dd className="mt-0.5 font-semibold text-emerald-300">
                +{summary.scoreBreakdown.completionBonus} pts
              </dd>
            </div>
            <div className="rounded-lg border border-violet-500/30 bg-violet-500/10 px-3 py-2">
              <dt className="text-violet-200">Verified Mission Score</dt>
              <dd className="mt-0.5 font-bold text-white">
                {summary.scoreBreakdown.totalMissionScore} pts
              </dd>
            </div>
          </dl>
        </div>
      )}

      {summary.takeaways.length > 0 && (
        <div className="rounded-xl border border-sky-500/25 bg-sky-500/5 p-5">
          <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-sky-300">
            <Sparkles className="h-4 w-4" />
            Safety Knowledge Gained
          </h3>
          <ul className="mt-3 space-y-2.5">
            {summary.takeaways.map((item) => (
              <li
                key={item.puzzleId}
                className="rounded-lg border border-slate-800/80 bg-slate-950/70 p-3 text-xs leading-relaxed text-slate-200"
              >
                <strong className="text-white">{item.title}:</strong>{" "}
                {item.explanation}
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl border border-violet-500/30 bg-violet-500/5 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-200">
              <Bot className="h-4 w-4 text-violet-300" />
              AI Post-Mission Learning Reflection
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Generate an educational recap tailored to this mission&apos;s
              digital-safety objectives (never alters your verified score).
            </p>
          </div>

          {!aiReflection && (
            <button
              type="button"
              disabled={loadingReflection}
              onClick={() => void handleGenerateReflection()}
              className="rounded-xl border border-violet-400/45 bg-violet-600/25 px-4 py-2 text-xs font-semibold text-violet-100 transition-colors hover:bg-violet-600/40 disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              {loadingReflection
                ? "Generating Reflection..."
                : "Generate AI Reflection"}
            </button>
          )}
        </div>

        {reflectionError && (
          <p className="mt-3 flex items-start gap-2 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-100">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{reflectionError}</span>
          </p>
        )}

        {aiReflection && (
          <div className="mt-4 space-y-3 border-t border-violet-500/20 pt-3">
            <p className="text-sm leading-relaxed text-slate-200">
              {aiReflection.reflection}
            </p>
            {aiReflection.keyTakeaways.length > 0 && (
              <ul className="space-y-1.5 text-xs text-slate-300">
                {aiReflection.keyTakeaways.map((tip) => (
                  <li key={tip} className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-slate-950/80 p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-violet-300">
              Next Progression
            </p>
            {summary.unlockedNextMissionId ? (
              <p className="mt-1 text-sm text-slate-200">
                Unlocked:{" "}
                <strong className="text-white">
                  {nextMissionTitle ?? summary.unlockedNextMissionId}
                </strong>
              </p>
            ) : summary.isGuestPreview ? (
              <p className="mt-1 flex items-center gap-1.5 text-sm text-amber-200">
                <Lock className="h-4 w-4 shrink-0" />
                Sign in with a player account to permanently save progress and
                unlock Mission 02 & Mission 03.
              </p>
            ) : (
              <p className="mt-1 text-sm text-emerald-200">
                All available CTRL+HER missions in ECHO have been completed!
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {summary.unlockedNextMissionId && (
              <Link
                href={`/play/${summary.unlockedNextMissionId}/simulation`}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-300"
              >
                <span>Continue to Next Mission</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            )}

            <Link
              href={`/play/${summary.missionId}/simulation`}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/50 hover:text-white"
            >
              <span>Return to EchoSpace</span>
            </Link>

            <button
              type="button"
              onClick={onReviewPuzzles}
              className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 transition-colors hover:border-sky-500/40 hover:text-white"
            >
              Review Challenges
            </button>

            <ProgressionDrawerButton
              activeMissionId={summary.missionId}
              label="All Missions & Achievements"
            />

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-800 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white"
            >
              <Home className="h-3.5 w-3.5" />
              <span>ECHO Home</span>
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
