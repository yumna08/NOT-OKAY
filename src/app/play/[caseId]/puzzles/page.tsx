import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Home } from "lucide-react";
import { PuzzleEngine } from "@/components/puzzles/PuzzleEngine";
import {
  getMissionById,
  getMissionBySlug,
  getPublicMissionSummaries,
  toPublicMission,
} from "@/features/echo/services/scenario.service";
import {
  getServerPuzzlesByMission,
  toPublicPuzzle,
} from "@/lib/scoring/puzzle-registry";
import { ECHO_MISSION_IDS } from "@/types/investigation";

export function generateStaticParams() {
  return ECHO_MISSION_IDS.map((caseId) => ({ caseId }));
}

function PuzzlesLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-300">
      <div className="space-y-2 text-center">
        <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-violet-500 border-t-transparent" />
        <p className="text-sm font-medium">Loading CTRL+HER puzzle console...</p>
      </div>
    </div>
  );
}

async function PuzzlesContent({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  const { caseId } = await params;
  const mission = getMissionById(caseId) ?? getMissionBySlug(caseId);
  const missionSummaries = getPublicMissionSummaries();

  if (!mission) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
        <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-slate-900/85 p-6 shadow-xl sm:p-8">
          <div className="flex items-center gap-3 text-rose-300">
            <AlertCircle className="h-6 w-6 shrink-0" />
            <h1 className="text-lg font-semibold text-white">
              Mission Not Found
            </h1>
          </div>

          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            No CTRL+HER puzzle room matched{" "}
            <code className="rounded bg-slate-800 px-1.5 py-0.5 text-xs text-violet-200">
              {caseId}
            </code>
            . Select one of the active missions below.
          </p>

          <div className="mt-5 space-y-2">
            {missionSummaries.map((item) => (
              <Link
                key={item.id}
                href={`/play/${item.id}/puzzles`}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-950/80 px-4 py-3 text-sm transition-colors hover:border-violet-500/50 hover:bg-slate-900"
              >
                <div>
                  <p className="font-semibold text-white">{item.title}</p>
                  <p className="text-xs text-slate-400">{item.id}</p>
                </div>
                <ArrowRight className="h-4 w-4 text-violet-300" />
              </Link>
            ))}
          </div>

          <div className="mt-6 border-t border-slate-800 pt-4">
            <Link
              href="/"
              className="inline-flex items-center gap-2 text-xs font-medium text-slate-300 hover:text-white"
            >
              <Home className="h-4 w-4" />
              Return to ECHO Home
            </Link>
          </div>
        </div>
      </main>
    );
  }

  const publicMission = toPublicMission(mission);
  const publicPuzzles = getServerPuzzlesByMission(mission.id).map(
    toPublicPuzzle
  );

  return (
    <PuzzleEngine
      missionId={publicMission.id}
      missionTitle={publicMission.title}
      missionDescription={publicMission.description}
      educationalObjective={publicMission.educationalObjective}
      clueLeads={publicMission.clueLeads}
      initialPuzzles={publicPuzzles}
      missionSummaries={missionSummaries}
    />
  );
}

export default function MissionPuzzlesPage({
  params,
}: {
  params: Promise<{ caseId: string }>;
}) {
  return (
    <Suspense fallback={<PuzzlesLoadingFallback />}>
      <PuzzlesContent params={params} />
    </Suspense>
  );
}
