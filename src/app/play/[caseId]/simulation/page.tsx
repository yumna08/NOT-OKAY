import type { Metadata } from "next";
import { Suspense } from "react";
import Link from "next/link";
import { AlertCircle, ArrowRight, Home, Lock } from "lucide-react";
import { EchoSpaceShell } from "@/components/simulation/EchoSpaceShell";
import type { EchoSection } from "@/components/simulation/types";
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
import { getPublicMissionSummaries } from "@/features/echo/services/scenario.service";
import { getAuthContext } from "@/lib/auth/session";
import { getAuthorizedScenarioForPlayer } from "@/services/mission.service";

export const metadata: Metadata = {
  title: "Simulation Sandbox",
  description:
    "Investigate realistic simulated social feeds, profiles, and messages in Not Okay.",
};

const VALID_SECTIONS: ReadonlySet<EchoSection> = new Set([
  "feed",
  "explore",
  "messages",
  "notifications",
  "profile",
  "post",
  "investigation",
]);

function parseSection(value: string | string[] | undefined): EchoSection {
  if (typeof value === "string" && VALID_SECTIONS.has(value as EchoSection)) {
    return value as EchoSection;
  }
  return "feed";
}

function parseSingleParam(
  value: string | string[] | undefined
): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function SimulationLoadingFallback() {
  return (
    <CyberPageShell>
      <div className="flex min-h-screen items-center justify-center px-4 text-[#FBF7FA]">
        <div className="space-y-2 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
            Initializing Not Okay simulation...
          </p>
        </div>
      </div>
    </CyberPageShell>
  );
}

async function SimulationContent({
  params,
  searchParams,
}: {
  params: Promise<{ caseId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const { caseId } = await params;
  const resolvedSearchParams = await searchParams;

  const ctx = await getAuthContext();
  const scenarioResult = await getAuthorizedScenarioForPlayer(
    caseId,
    ctx.isAuthenticated ? ctx.player.id : null,
    { isGuest: ctx.isAuthenticated ? ctx.player.isGuest : false }
  );
  const missionSummaries = getPublicMissionSummaries();

  if (!scenarioResult.ok) {
    const isLocked = scenarioResult.code === "MISSION_LOCKED";
    return (
      <CyberPageShell>
        <main className="flex flex-1 items-center justify-center px-4 py-12">
          <div className="relative w-full max-w-lg rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 shadow-[0_0_40px_rgba(91,55,101,0.22)] sm:p-8">
            <CornerBrackets size="h-3 w-3" />
            <div
              className={`flex items-center gap-3 ${isLocked ? "text-[#F3CCDE]" : "text-rose-300"}`}
            >
              {isLocked ? (
                <Lock className="h-6 w-6 shrink-0" />
              ) : (
                <AlertCircle className="h-6 w-6 shrink-0" />
              )}
              <h1 className="text-lg font-semibold text-[#FBF7FA]">
                {isLocked ? "Mission Locked" : "Mission Not Found"}
              </h1>
            </div>

            <p className="mt-3 text-sm leading-relaxed text-[#B7A6B8]">
              {isLocked ? (
                scenarioResult.message
              ) : (
                <>
                  No Not Okay simulation scenario matched{" "}
                  <code className="rounded bg-[#160F1D] px-1.5 py-0.5 font-mono text-xs text-[#F3CCDE]">
                    {caseId}
                  </code>
                  . Choose one of the available fictional safety missions below.
                </>
              )}
            </p>

            <div className="mt-5 space-y-2">
              {missionSummaries.map((item) => (
                <Link
                  key={item.id}
                  href={`/play/${item.id}/simulation`}
                  className="flex items-center justify-between rounded-xl border border-[#63476A]/65 bg-[#160F1D]/85 px-4 py-3 text-sm transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35]"
                >
                  <div>
                    <p className="font-semibold text-[#FBF7FA]">{item.title}</p>
                    <p className="font-mono text-xs text-[#BA88AE]">{item.id}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 text-[#F3CCDE]" />
                </Link>
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between border-t border-[#63476A]/45 pt-4">
              <Link
                href="/"
                className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-[0.12em] text-[#B7A6B8] hover:text-[#FBF7FA]"
              >
                <Home className="h-3.5 w-3.5" />
                Return to Home
              </Link>
              {isLocked && (!ctx.isAuthenticated || ctx.player.isGuest) && (
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:text-white"
                >
                  Sign in to continue
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
          </div>
        </main>
      </CyberPageShell>
    );
  }

  return (
    <EchoSpaceShell
      mission={scenarioResult.data}
      missionSummaries={missionSummaries}
      initialSection={parseSection(resolvedSearchParams.section)}
      initialProfileId={parseSingleParam(resolvedSearchParams.profileId)}
      initialPostId={parseSingleParam(resolvedSearchParams.postId)}
      initialConversationId={parseSingleParam(
        resolvedSearchParams.conversationId
      )}
    />
  );
}

export default function SimulationPage({
  params,
  searchParams,
}: {
  params: Promise<{ caseId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <Suspense fallback={<SimulationLoadingFallback />}>
      <SimulationContent params={params} searchParams={searchParams} />
    </Suspense>
  );
}
