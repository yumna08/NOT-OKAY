"use client";

import Link from "next/link";
import { Bell, Lock, Menu, Radar, Search, UserCheck, X } from "lucide-react";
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
  missionSummaries,
  focalProfile,
  searchQuery,
  unreadNotifications,
  authenticated = null,
  missionAccessMap,
  onSearchChange,
  onOpenMobileMenu,
  onOpenNotifications,
  onOpenFocalProfile,
}: EchoTopbarProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/85 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onOpenMobileMenu}
            aria-label="Open navigation menu"
            className="inline-flex items-center justify-center rounded-lg border border-slate-800 bg-slate-900 p-2 text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 lg:hidden"
          >
            <Menu className="h-5 w-5" />
          </button>

          <div className="flex items-center gap-2 lg:hidden">
            <Radar className="h-5 w-5 text-violet-400" />
            <span className="text-sm font-semibold text-white">EchoSpace</span>
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-violet-300 ring-1 ring-violet-500/30">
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
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Filter posts, comments, or handles..."
              aria-label="Filter current mission content"
              className="w-full rounded-xl border border-slate-800 bg-slate-900/90 py-1.5 pl-9 pr-8 text-sm text-slate-100 placeholder:text-slate-500 focus:border-violet-500/60 focus:outline-none focus:ring-2 focus:ring-violet-500/20"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange("")}
                aria-label="Clear filter"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        <div className="order-2 flex items-center gap-2 md:order-3">
          <ProgressionDrawerButton activeMissionId={mission.id} label="Progress" />

          {authenticated !== null && (
            <span
              title={
                authenticated
                  ? "Signed-in account: investigation progress syncs with backend"
                  : "Guest simulation mode: progress saved locally in browser"
              }
              className={`hidden items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-medium lg:inline-flex ${
                authenticated
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
                  : "border-slate-700 bg-slate-900/90 text-slate-300"
              }`}
            >
              <UserCheck className="h-3 w-3" />
              {authenticated ? "Account Synced" : "Guest · Local"}
            </span>
          )}

          <nav
            aria-label="Switch simulation mission"
            className="hidden items-center gap-1 rounded-xl border border-slate-800 bg-slate-900/80 p-1 sm:flex"
          >
            {missionSummaries.map((item, idx) => {
              const active = item.id === mission.id;
              const accessInfo = missionAccessMap?.get(item.id);
              const isLocked = accessInfo ? !accessInfo.accessible : false;
              const linkTitle = isLocked && accessInfo?.unlockRequirement
                ? `${item.title} (${accessInfo.unlockRequirement})`
                : item.title;
              return (
                <Link
                  key={item.id}
                  href={`/play/${item.id}/simulation`}
                  title={linkTitle}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    active
                      ? "bg-violet-600 text-white shadow-xs"
                      : isLocked
                        ? "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
                        : "text-slate-300 hover:bg-slate-800 hover:text-white"
                  }`}
                >
                  <span>M0{idx + 1}</span>
                  {isLocked && <Lock className="h-3 w-3 text-amber-400/90" />}
                </Link>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Open notifications (${unreadNotifications})`}
            className="relative rounded-xl border border-slate-800 bg-slate-900/90 p-2 text-slate-300 transition-colors hover:border-slate-700 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <Bell className="h-4.5 w-4.5" />
            {unreadNotifications > 0 && (
              <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-violet-500 px-1 text-[10px] font-bold text-white">
                {unreadNotifications}
              </span>
            )}
          </button>

          {focalProfile && (
            <button
              type="button"
              onClick={onOpenFocalProfile}
              className="flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900/90 py-1 pl-1.5 pr-2.5 text-left transition-colors hover:border-violet-500/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              <EchoAvatar
                src={focalProfile.avatar}
                alt={focalProfile.displayName}
                size="sm"
                verificationStatus={focalProfile.verificationStatus}
              />
              <div className="hidden text-xs xl:block">
                <p className="font-medium text-slate-100">
                  {focalProfile.displayName}
                </p>
                <p className="text-slate-400">@{focalProfile.username}</p>
              </div>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
