"use client";

import { AlertTriangle, Compass, Shield, Sparkles } from "lucide-react";
import type {
  PublicEchoMission,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { EchoLearningAssistant } from "../ai/EchoLearningAssistant";
import { EchoAvatar } from "./EchoAvatar";

interface EchoRightPanelProps {
  mission: PublicEchoMission;
  trendingTopics: readonly string[];
  onOpenProfile: (profileId: string) => void;
  onSelectTopic: (topic: string) => void;
}

export function EchoRightPanel({
  mission,
  trendingTopics,
  onOpenProfile,
  onSelectTopic,
}: EchoRightPanelProps) {
  return (
    <aside className="hidden w-80 shrink-0 space-y-4 xl:block">
      <div className="sticky top-20 space-y-4">
        <section
          aria-labelledby="mission-brief-heading"
          className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="mission-brief-heading"
              className="flex items-center gap-2 text-sm font-semibold text-white"
            >
              <Shield className="h-4 w-4 text-violet-400" />
              Mission Briefing
            </h2>
            <span className="rounded-full bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium capitalize text-slate-300">
              {mission.difficulty} · {mission.estimatedDuration}
            </span>
          </div>
          <p className="mt-2 text-xs leading-relaxed text-slate-300">
            {mission.story}
          </p>

          {mission.contentWarning && (
            <div className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs text-amber-200">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
              <span>{mission.contentWarning}</span>
            </div>
          )}

          <div className="mt-3 border-t border-slate-800 pt-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Investigation Guidance
            </p>
            <ul className="mt-2 space-y-1.5 text-xs text-slate-300">
              {mission.investigationObjectives.map((objective) => (
                <li key={objective} className="flex items-start gap-2">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-400" />
                  <span>{objective}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section
          aria-labelledby="suggested-profiles-heading"
          className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4"
        >
          <h2
            id="suggested-profiles-heading"
            className="flex items-center gap-2 text-sm font-semibold text-white"
          >
            <Sparkles className="h-4 w-4 text-blue-400" />
            Accounts in This Case
          </h2>
          <ul className="mt-3 space-y-2.5">
            {mission.profiles.map((profile: SimulatedProfile) => (
              <li key={profile.id}>
                <button
                  type="button"
                  onClick={() => onOpenProfile(profile.id)}
                  className="flex w-full items-center justify-between gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-slate-800/80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <EchoAvatar
                      src={profile.avatar}
                      alt={profile.displayName}
                      size="sm"
                      verificationStatus={profile.verificationStatus}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-slate-100">
                        {profile.displayName}
                      </p>
                      <p className="truncate text-[11px] text-slate-400">
                        @{profile.username}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-lg border border-slate-700 bg-slate-950/70 px-2 py-1 text-[11px] font-medium text-slate-300">
                    View
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section
          aria-labelledby="trending-topics-heading"
          className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4"
        >
          <h2
            id="trending-topics-heading"
            className="flex items-center gap-2 text-sm font-semibold text-white"
          >
            <Compass className="h-4 w-4 text-violet-400" />
            Trending on EchoSpace
          </h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {trendingTopics.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => onSelectTopic(topic)}
                className="rounded-full border border-slate-800 bg-slate-950/80 px-3 py-1 text-xs font-medium text-slate-300 transition-colors hover:border-violet-500/40 hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
              >
                {topic}
              </button>
            ))}
          </div>
        </section>

        <EchoLearningAssistant
          missionId={mission.id}
          missionTitle={mission.title}
        />
      </div>
    </aside>
  );
}
