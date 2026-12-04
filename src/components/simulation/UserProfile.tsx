"use client";

import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  Lock,
  Search,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedPost,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import type { EchoClue } from "@/types/investigation";
import { EchoAvatar } from "./EchoAvatar";
import { formatCount, formatEchoDate } from "./format";
import { PostCard } from "./PostCard";
import { SourceInvestigationBox } from "./SourceInvestigationBox";

interface UserProfileProps {
  profile: SimulatedProfile;
  allProfiles: readonly SimulatedProfile[];
  userPosts: readonly SimulatedPost[];
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  investigationSummary?: SourceInvestigationSummary;
  collectingClueId?: string | null;
  getPostSummary?: (postId: string) => SourceInvestigationSummary;
  onCollectClue?: (
    sourceType: EchoClue["sourceType"],
    sourceId: string,
    clueId: string
  ) => void | Promise<unknown>;
  onOpenDashboard?: () => void;
  onBackToFeed: () => void;
  onSelectProfile: (profileId: string) => void;
  onOpenPost: (postId: string) => void;
}

const ACCOUNT_STATUS_STYLES: Record<
  SimulatedProfile["accountStatus"],
  { label: string; className: string }
> = {
  active: {
    label: "Active Account",
    className: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  },
  restricted: {
    label: "Restricted",
    className: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  },
  flagged_review: {
    label: "Flagged for Review",
    className: "border-rose-500/35 bg-rose-500/15 text-rose-200",
  },
};

const PRIVACY_RISK_STYLES = {
  safe: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-200",
  exposed: "border-rose-500/35 bg-rose-500/15 text-rose-200",
} as const;

export function UserProfile({
  profile,
  allProfiles,
  userPosts,
  profileMap,
  investigationSummary,
  collectingClueId,
  getPostSummary,
  onCollectClue,
  onOpenDashboard,
  onBackToFeed,
  onSelectProfile,
  onOpenPost,
}: UserProfileProps) {
  const statusMeta = ACCOUNT_STATUS_STYLES[profile.accountStatus];

  return (
    <section aria-labelledby="profile-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to Feed</span>
        </button>

        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Switch between fictional profiles"
        >
          {allProfiles.map((candidate) => {
            const active = candidate.id === profile.id;
            return (
              <button
                key={candidate.id}
                type="button"
                onClick={() => onSelectProfile(candidate.id)}
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                  active
                    ? "bg-violet-600 text-white"
                    : "border border-slate-800 bg-slate-900 text-slate-300 hover:border-slate-700 hover:text-white"
                }`}
              >
                @{candidate.username}
              </button>
            );
          })}
        </div>
      </div>

      <article
        data-echo-source-type="profile"
        data-echo-source-id={profile.id}
        data-echo-investigatable={String(profile.investigatable)}
        className="overflow-hidden rounded-2xl border border-slate-800/90 bg-slate-900/80"
      >
        <div className="h-24 bg-gradient-to-r from-violet-900/50 via-slate-900 to-blue-900/50" />

        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
            <EchoAvatar
              src={profile.avatar}
              alt={profile.displayName}
              size="xl"
              verificationStatus={profile.verificationStatus}
            />

            <div className="flex flex-wrap items-center gap-2 pt-2">
              {profile.investigatable && (
                <span className="inline-flex items-center gap-1 rounded-full border border-violet-500/35 bg-violet-500/15 px-2.5 py-1 text-xs font-medium text-violet-200">
                  <Search className="h-3.5 w-3.5" />
                  <span>Inspectable Profile</span>
                </span>
              )}
              <span
                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-medium ${statusMeta.className}`}
              >
                {profile.accountStatus === "flagged_review" ? (
                  <ShieldAlert className="h-3.5 w-3.5" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5" />
                )}
                <span>{statusMeta.label}</span>
              </span>
            </div>
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="profile-heading"
                className="text-xl font-bold text-white"
              >
                {profile.displayName}
              </h2>
              {profile.verificationStatus === "verified" && (
                <span className="inline-flex items-center gap-1 rounded-full bg-sky-500/15 px-2 py-0.5 text-xs font-medium text-sky-300 ring-1 ring-sky-500/30">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}
              {profile.verificationStatus === "unverified" && (
                <span className="rounded-full bg-slate-800 px-2 py-0.5 text-xs text-slate-400">
                  Unverified
                </span>
              )}
            </div>
            <p className="text-sm text-slate-400">@{profile.username}</p>

            <p className="mt-3 text-sm leading-relaxed text-slate-200">
              {profile.bio}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-300">
              <span>
                <strong className="font-semibold text-white">
                  {formatCount(profile.followerCount)}
                </strong>{" "}
                <span className="text-slate-400">Followers</span>
              </span>
              <span>
                <strong className="font-semibold text-white">
                  {formatCount(profile.followingCount)}
                </strong>{" "}
                <span className="text-slate-400">Following</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-slate-400">
                <Calendar className="h-3.5 w-3.5" />
                Joined {formatEchoDate(profile.joinedDate)}
              </span>
            </div>

            {profile.investigatable &&
              investigationSummary?.isInvestigatable &&
              onCollectClue && (
                <div className="mt-4">
                  <SourceInvestigationBox
                    key={profile.id}
                    summary={investigationSummary}
                    label="Investigate Profile"
                    collectingClueId={collectingClueId}
                    onCollectClue={onCollectClue}
                    onOpenDashboard={onOpenDashboard}
                  />
                </div>
              )}
          </div>
        </div>
      </article>

      {profile.privacySettings && profile.privacySettings.length > 0 && (
        <section
          aria-labelledby="privacy-settings-heading"
          className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              id="privacy-settings-heading"
              className="flex items-center gap-2 text-sm font-semibold text-white"
            >
              <Lock className="h-4 w-4 text-violet-400" />
              Account Privacy Snapshot
            </h3>
            <span className="text-xs text-slate-400">
              Simulated account configuration
            </span>
          </div>

          <ul className="mt-3 divide-y divide-slate-800/80">
            {profile.privacySettings.map((setting) => (
              <li
                key={setting.id}
                data-echo-privacy-id={setting.id}
                data-echo-investigatable={String(setting.investigatable)}
                className="flex flex-col justify-between gap-2 py-3 first:pt-1 last:pb-0 sm:flex-row sm:items-center"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium text-slate-100">
                    {setting.label}
                  </p>
                  <p className="mt-0.5 text-xs text-slate-300">
                    Current: {setting.currentValue}
                  </p>
                </div>
                <span
                  className={`inline-flex shrink-0 self-start rounded-full border px-2.5 py-0.5 text-[11px] font-medium capitalize sm:self-center ${PRIVACY_RISK_STYLES[setting.riskLevel]}`}
                >
                  {setting.riskLevel}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Posts by {profile.displayName} ({userPosts.length})
        </h3>
        {userPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 text-center text-sm text-slate-400">
            @{profile.username} has not published any feed posts in this
            scenario.
          </div>
        ) : (
          <div className="space-y-4">
            {userPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                author={profile}
                profileMap={profileMap}
                investigationSummary={getPostSummary?.(post.id)}
                onOpenProfile={onSelectProfile}
                onOpenPost={onOpenPost}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
