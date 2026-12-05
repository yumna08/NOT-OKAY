"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight, Award, CheckCircle2, Lock, Puzzle, Radar } from "lucide-react";
import { getClientInvestigationProgress } from "@/features/echo/services/investigation.client";
import type { PublicClueLead } from "@/types/investigation";

interface MissionStepCardsProps {
  missionId: string;
  missionStatus: string;
  totalClues: number;
  totalPuzzles: number;
  serverDiscoveredCount: number | null;
  serverSolvedPuzzleCount: number | null;
  isRegistered: boolean;
  clueLeads: readonly PublicClueLead[];
}

function subscribeStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

export function MissionStepCards({
  missionId,
  missionStatus,
  totalClues,
  totalPuzzles,
  serverDiscoveredCount,
  serverSolvedPuzzleCount,
  isRegistered,
  clueLeads,
}: MissionStepCardsProps) {
  const leadsList = useMemo(() => [...clueLeads], [clueLeads]);

  const guestSnapshot = useSyncExternalStore(
    subscribeStorage,
    () => {
      if (isRegistered) return "null";
      try {
        const localInv = getClientInvestigationProgress(missionId, leadsList);
        const rawPuz = window.localStorage.getItem(
          `echo:guest-puzzles:v1:${missionId}`
        );
        let puzCount = 0;
        if (rawPuz) {
          const parsed = JSON.parse(rawPuz) as { solvedIds?: unknown };
          if (Array.isArray(parsed.solvedIds)) {
            puzCount = parsed.solvedIds.length;
          }
        }
        return `${localInv.discoveredCount}:${puzCount}`;
      } catch {
        return "0:0";
      }
    },
    () => "null"
  );

  const [guestClues, guestPuzzles] = useMemo(() => {
    if (guestSnapshot === "null") return [0, 0] as const;
    const [c, p] = guestSnapshot.split(":");
    return [Number(c) || 0, Number(p) || 0] as const;
  }, [guestSnapshot]);

  const cluesCount = isRegistered ? (serverDiscoveredCount ?? 0) : guestClues;
  const puzzlesCount = isRegistered
    ? (serverSolvedPuzzleCount ?? 0)
    : guestPuzzles;

  const isMissionCompleted = missionStatus === "completed";
  const step1Done =
    (totalClues > 0 && cluesCount >= totalClues) ||
    puzzlesCount > 0 ||
    isMissionCompleted;
  const step2Unlocked = step1Done;
  const step2Done =
    isMissionCompleted || (totalPuzzles > 0 && puzzlesCount >= totalPuzzles);
  const step3Unlocked = isRegistered && step2Done;

  return (
    <section aria-label="Mission progression steps" className="grid gap-4 md:grid-cols-3">
      {/* STEP 01 — SIMULATION */}
      <article
        className={`flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
          step1Done
            ? "border-emerald-400/50 bg-[#211629]/95"
            : "border-[#F3CCDE]/60 bg-[#2D1D35]/90 shadow-[0_0_24px_rgba(214,168,196,0.14)]"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#160F1D] text-[#F3CCDE]">
              <Radar className="h-5 w-5" />
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                step1Done
                  ? "border-emerald-400/45 bg-emerald-950/60 text-emerald-300"
                  : "border-[#D6A8C4]/60 bg-[#5B3765] text-[#F3CCDE]"
              }`}
            >
              {step1Done && <CheckCircle2 className="h-3 w-3" />}
              {step1Done ? "Completed" : "Step 1 · Open"}
            </span>
          </div>

          <h2 className="mt-4 text-base font-bold text-[#FBF7FA]">
            1. Social Simulation
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
            Inspect simulated profiles, posts, and messages inside EchoSpace to
            collect all {totalClues} clues.
          </p>

          <div className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#D6A8C4]">
            Progress: {cluesCount} / {totalClues} clues
          </div>
        </div>

        <Link
          href={`/play/${missionId}/simulation`}
          className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
        >
          {step1Done ? "Review Simulation" : "Start Simulation"}
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </article>

      {/* STEP 02 — VERIFICATION PUZZLES */}
      <article
        className={`flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
          step2Done
            ? "border-emerald-400/50 bg-[#211629]/95"
            : step2Unlocked
              ? "border-[#F3CCDE]/60 bg-[#2D1D35]/90 shadow-[0_0_24px_rgba(214,168,196,0.14)]"
              : "border-[#63476A]/60 bg-[#160F1D]/85 opacity-85"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                step2Unlocked
                  ? "border-[#D6A8C4]/45 bg-[#211629] text-[#F3CCDE]"
                  : "border-[#63476A]/65 bg-[#211629]/70 text-[#817382]"
              }`}
            >
              {step2Unlocked ? (
                <Puzzle className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                step2Done
                  ? "border-emerald-400/45 bg-emerald-950/60 text-emerald-300"
                  : step2Unlocked
                    ? "border-[#D6A8C4]/60 bg-[#5B3765] text-[#F3CCDE]"
                    : "border-[#63476A] bg-[#211629] text-[#B7A6B8]"
              }`}
            >
              {!step2Unlocked && <Lock className="h-3 w-3" />}
              {step2Done && <CheckCircle2 className="h-3 w-3" />}
              {step2Done
                ? "Completed"
                : step2Unlocked
                  ? "Step 2 · Unlocked"
                  : "Step 2 · Locked"}
            </span>
          </div>

          <h2 className="mt-4 text-base font-bold text-[#FBF7FA]">
            2. Verification Puzzles
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
            Corroborate your simulation evidence across {totalPuzzles} interactive
            verification challenges to clear the mission.
          </p>

          <div className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#D6A8C4]">
            {step2Unlocked
              ? `Solved: ${puzzlesCount} / ${totalPuzzles} puzzles`
              : `Finish Simulation (${cluesCount}/${totalClues} clues) to unlock`}
          </div>
        </div>

        {step2Unlocked ? (
          <Link
            href={`/play/${missionId}/puzzles`}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
          >
            {step2Done ? "Review Puzzles" : "Open Puzzles"}
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="mt-5 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-[#63476A]/70 bg-[#211629]/80 px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#817382]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Complete Simulation First</span>
          </button>
        )}
      </article>

      {/* STEP 03 — MISSION COMPLETED SUMMARY */}
      <article
        className={`flex flex-col justify-between rounded-2xl border p-6 transition-colors ${
          step3Unlocked
            ? "border-[#F3CCDE]/65 bg-[#2D1D35]/90 shadow-[0_0_24px_rgba(214,168,196,0.14)]"
            : "border-[#63476A]/60 bg-[#160F1D]/85 opacity-85"
        }`}
      >
        <div>
          <div className="flex items-center justify-between gap-2">
            <span
              className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border ${
                step3Unlocked
                  ? "border-emerald-400/50 bg-emerald-950/60 text-emerald-300"
                  : "border-[#63476A]/65 bg-[#211629]/70 text-[#817382]"
              }`}
            >
              {step3Unlocked ? (
                <Award className="h-5 w-5" />
              ) : (
                <Lock className="h-5 w-5" />
              )}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider ${
                step3Unlocked
                  ? "border-emerald-400/45 bg-emerald-950/60 text-emerald-300"
                  : "border-[#63476A] bg-[#211629] text-[#B7A6B8]"
              }`}
            >
              {!step3Unlocked && <Lock className="h-3 w-3" />}
              {step3Unlocked ? "Step 3 · Ready" : "Step 3 · Locked"}
            </span>
          </div>

          <h2 className="mt-4 text-base font-bold text-[#FBF7FA]">
            3. Mission Completed Summary
          </h2>
          <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
            Review verified scores, unlocked safety badges, takeaways, and your
            next unlocked investigation.
          </p>

          <div className="mt-4 font-mono text-[11px] uppercase tracking-wider text-[#D6A8C4]">
            {step3Unlocked
              ? "Verified Debrief Available"
              : !isRegistered && step2Done
                ? "Sign up to unlock verified summary"
                : "Finish Step 2 (Puzzles) to unlock"}
          </div>
        </div>

        {step3Unlocked ? (
          <Link
            href={`/play/${missionId}/results`}
            className="mt-5 inline-flex items-center justify-center gap-2 rounded-lg border border-emerald-400/50 bg-emerald-700/80 px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-white hover:bg-emerald-600"
          >
            View Completed Summary
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        ) : (
          <button
            type="button"
            disabled
            aria-disabled="true"
            className="mt-5 inline-flex w-full cursor-not-allowed items-center justify-center gap-2 rounded-lg border border-[#63476A]/70 bg-[#211629]/80 px-4 py-2.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#817382]"
          >
            <Lock className="h-3.5 w-3.5" />
            <span>Complete Puzzles First</span>
          </button>
        )}
      </article>
    </section>
  );
}
