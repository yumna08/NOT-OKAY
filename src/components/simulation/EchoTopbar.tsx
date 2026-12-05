"use client";

import { Bell, Menu, Radar, Search, X } from "lucide-react";
import type {
  MissionNavSummary,
  PublicEchoMission,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { ProgressionDrawerButton } from "../progression/ProgressionModal";
import { EchoAvatar } from "./EchoAvatar";

export interface MissionAccessSummary {
  accessible: boolean;
  unlockRequirement: string | null;
}

interface EchoTopbarProps {
  mission: PublicEchoMission;
  missionSummaries: readonly MissionNavSummary[];
  focalProfile: SimulatedProfile | undefined;
  searchQuery: string;
  unreadNotifications: number;
  authenticated?: boolean | null;
  missionAccessMap?: ReadonlyMap<string, MissionAccessSummary>;
  onSearchChange: (value: string) => void;
  onOpenMobileMenu: () => void;
  onOpenNotifications: () => void;
  onOpenFocalProfile: () => void;
}

export function EchoTopbar({
  mission,
  focalProfile,
  searchQuery,
  unreadNotifications,
  onSearchChange,
  onOpenMobileMenu,
  onOpenNotifications,
  onOpenFocalProfile,
}: EchoTopbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#63476A]/65 bg-[#160F1D]/92 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex items-center justify-center rounded-lg border border-[#63476A] bg-[#211629] p-2 text-[#F3CCDE] hover:border-[#BA88AE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 lg:hidden">
            <Radar className="h-5 w-5 text-[#F3CCDE]" />
            <span className="text-sm font-semibold text-white">Not Okay</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-[#9E6899]/25 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-[#F3CCDE] ring-1 ring-[#D6A8C4]/35">
                {mission.id}
              </span>
              <h1 className="truncate text-sm font-semibold text-slate-100 sm:text-base">
                {mission.title}
              </h1>
            </div>
          </div>
        </div>

        <div className="order-3 flex w-full items-center gap-2 md:order-2 md:w-auto md:flex-1 md:justify-center">
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#BA88AE]" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter posts, comments, or handles..."
              aria-label="Filter current mission content"
              className="w-full rounded-lg border border-[#63476A] bg-[#211629] py-1.5 pl-9 pr-8 text-sm text-[#FBF7FA] placeholder:text-[#817382] focus:border-[#D6A8C4] focus:outline-none focus:ring-2 focus:ring-[#9E6899]/40"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#BA88AE] hover:text-[#F3CCDE]"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="order-2 flex items-center gap-2 md:order-3">
          <ProgressionDrawerButton activeMissionId={mission.id} label="Progress" />

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Open notifications (${unreadNotifications})`}
            className="relative rounded-lg border border-[#63476A] bg-[#211629] p-2 text-[#D6A8C4] transition-colors hover:border-[#BA88AE] hover:text-[#F3CCDE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadNotifications > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#9E6899] px-1 font-mono text-[10px] font-bold text-white">
                {unreadNotifications}
              </span>
            )}
          </button>

          {focalProfile && (
            <button
              type="button"
              onClick={onOpenFocalProfile}
              className="flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#211629] py-1 pl-1.5 pr-2.5 text-left transition-colors hover:border-[#BA88AE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
            >
              <EchoAvatar
                src={focalProfile.avatar}
                alt={focalProfile.displayName}
                size="sm"
                verificationStatus={focalProfile.verificationStatus}
              />
              <div className="hidden text-xs xl:block">
                <p className="font-medium text-[#FBF7FA]">
                  {focalProfile.displayName}
                </p>
                <p className="text-[#B7A6B8]">@{focalProfile.username}</p>
              </div>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
