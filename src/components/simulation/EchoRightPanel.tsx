"use client";

import { AlertTriangle, Shield, Users } from "lucide-react";
import type {
  PublicEchoMission,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { EchoAvatar } from "./EchoAvatar";

interface EchoRightPanelProps {
  mission: PublicEchoMission;
  onOpenProfile: (profileId: string) => void;
}

export function EchoRightPanel({
  mission,
  onOpenProfile,
}: EchoRightPanelProps) {
  return (
    <aside className="hidden w-80 shrink-0 space-y-4 xl:block">
      <div className="sticky top-20 space-y-4">
        <section
          aria-labelledby="mission-brief-heading"
          className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-4"
        >
          <div className="flex items-center justify-between gap-2">
            <h2
              id="mission-brief-heading"
              className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F3CCDE]"
            >
              <Shield className="h-4 w-4 text-[#D6A8C4]" />
              Mission Brief
            </h2>
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#BA88AE]">
              {mission.estimatedDuration}
            </span>
          </div>

          <p className="mt-2.5 text-xs leading-relaxed text-[#FBF7FA]/90">
            {mission.story}
          </p>

          {mission.contentWarning && (
            <div className="mt-2.5 flex items-start gap-2 rounded-lg border border-[#9E6899]/40 bg-[#160F1D]/70 px-2.5 py-2 text-[11px] text-[#F3CCDE]">
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6A8C4]" />
              <span>{mission.contentWarning}</span>
            </div>
          )}

          <ol className="mt-3 space-y-1.5 border-t border-[#63476A]/40 pt-3 text-xs text-[#D6A8C4]">
            {mission.investigationObjectives.map((objective, idx) => (
              <li key={objective} className="flex items-start gap-2">
                <span className="font-mono text-[11px] font-semibold text-[#BA88AE]">
                  {idx + 1}.
                </span>
                <span>{objective}</span>
              </li>
            ))}
          </ol>
        </section>

        <section
          aria-labelledby="suggested-profiles-heading"
          className="rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-4"
        >
          <h2
            id="suggested-profiles-heading"
            className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F3CCDE]"
          >
            <Users className="h-4 w-4 text-[#D6A8C4]" />
            Accounts in This Case
          </h2>
          <ul className="mt-3 space-y-2">
            {mission.profiles.map((profile: SimulatedProfile) => (
              <li key={profile.id}>
                <button
                  type="button"
                  onClick={() => onOpenProfile(profile.id)}
                  className="flex w-full items-center justify-between gap-2.5 rounded-xl p-2 text-left transition-colors hover:bg-[#2D1D35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
                >
                  <div className="flex min-w-0 items-center gap-2.5">
                    <EchoAvatar
                      src={profile.avatar}
                      alt={profile.displayName}
                      size="sm"
                      verificationStatus={profile.verificationStatus}
                    />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-semibold text-[#FBF7FA]">
                        {profile.displayName}
                      </p>
                      <p className="truncate font-mono text-[11px] text-[#B7A6B8]">
                        @{profile.username}
                      </p>
                    </div>
                  </div>
                  <span className="shrink-0 rounded border border-[#63476A] bg-[#160F1D] px-2 py-0.5 font-mono text-[10px] font-medium uppercase tracking-wider text-[#F3CCDE]">
                    Inspect
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </aside>
  );
}
