"use client";

import { useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  Calendar,
  GitCompare,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedPost,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import type { EchoClue } from "@/types/investigation";
import { ClueIndicator } from "./ClueIndicator";
import { EchoAvatar } from "./EchoAvatar";
import { formatCount, formatEchoDate } from "./format";
import { PostCard } from "./PostCard";
import { PrivacySettings } from "./PrivacySettings";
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
    className: "border-emerald-300 bg-emerald-50 text-emerald-800",
  },
  restricted: {
    label: "Restricted",
    className: "border-amber-300 bg-amber-50 text-amber-800",
  },
  flagged_review: {
    label: "Flagged for Review",
    className: "border-rose-300 bg-rose-50 text-rose-800",
  },
};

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
  const [compareOpen, setCompareOpen] = useState(false);
  const [compareWithId, setCompareWithId] = useState<string | null>(null);
  const [followedIds, setFollowedIds] = useState<string[]>([]);

  const otherProfiles = allProfiles.filter((p) => p.id !== profile.id);
  const compareTarget =
    otherProfiles.find((p) => p.id === compareWithId) ??
    otherProfiles[0] ??
    null;

  const isFollowing = followedIds.includes(profile.id);
  const toggleFollow = () => {
    setFollowedIds((prev) =>
      prev.includes(profile.id)
        ? prev.filter((id) => id !== profile.id)
        : [...prev, profile.id]
    );
  };

  return (
    <section aria-labelledby="profile-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToFeed}
          className="inline-flex items-center gap-2 rounded-xl border border-[#EADCE7] bg-white px-3 py-1.5 text-xs font-medium text-[#5B3765] transition-colors hover:border-[#BA88AE] hover:bg-[#F7EDF3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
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
                className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765] ${
                  active
                    ? "bg-[#5B3765] text-white"
                    : "border border-[#EADCE7] bg-white text-[#5B3765] hover:border-[#BA88AE] hover:bg-[#F7EDF3]"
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
        className="overflow-hidden rounded-2xl border border-[#EADCE7] bg-white shadow-xs"
      >
        <div className="h-24 bg-gradient-to-r from-[#5B3765] via-[#9E6899] to-[#D6A8C4]" />

        <div className="px-5 pb-5 sm:px-6 sm:pb-6">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-3">
            <EchoAvatar
              src={profile.avatar}
              alt={profile.displayName}
              size="xl"
              verificationStatus={profile.verificationStatus}
            />

            <div className="flex flex-wrap items-center gap-2 pt-2">
              <ClueIndicator
                investigatable={profile.investigatable}
                collectedCount={investigationSummary?.collectedCount ?? 0}
                totalCount={investigationSummary?.totalSourceClues ?? 0}
                variantLabel="Profile"
              />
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

              <button
                type="button"
                aria-pressed={isFollowing}
                onClick={toggleFollow}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765] ${
                  isFollowing
                    ? "border-[#5B3765] bg-[#5B3765] text-white"
                    : "border-[#D6A8C4] bg-[#F7EDF3] text-[#5B3765] hover:bg-[#F3CCDE]"
                }`}
              >
                {isFollowing ? (
                  <>
                    <UserCheck className="h-3.5 w-3.5" />
                    <span>Following</span>
                  </>
                ) : (
                  <>
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Follow</span>
                  </>
                )}
              </button>

              {otherProfiles.length > 0 && (
                <button
                  type="button"
                  aria-expanded={compareOpen}
                  onClick={() => setCompareOpen((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765] ${
                    compareOpen
                      ? "border-[#9E6899] bg-[#F3CCDE] text-[#5B3765]"
                      : "border-[#EADCE7] bg-white text-[#5B3765] hover:border-[#BA88AE]"
                  }`}
                >
                  <GitCompare className="h-3.5 w-3.5" />
                  <span>{compareOpen ? "Hide Compare" : "Compare Accounts"}</span>
                </button>
              )}
            </div>
          </div>

          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-2">
              <h2
                id="profile-heading"
                className="text-xl font-bold text-[#38263D]"
              >
                {profile.displayName}
              </h2>
              {profile.verificationStatus === "verified" && (
                <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700">
                  <BadgeCheck className="h-3.5 w-3.5" />
                  Verified
                </span>
              )}
              {profile.verificationStatus === "unverified" && (
                <span className="rounded-full border border-[#EADCE7] bg-[#FBF7FA] px-2 py-0.5 text-xs text-[#817382]">
                  Unverified
                </span>
              )}
            </div>
            <p className="text-sm text-[#817382]">@{profile.username}</p>

            <p className="mt-3 text-sm leading-relaxed text-[#38263D]">
              {profile.bio}
            </p>

            <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#817382]">
              <span>
                <strong className="font-semibold text-[#38263D]">
                  {formatCount(profile.followerCount + (isFollowing ? 1 : 0))}
                </strong>{" "}
                <span>Followers</span>
              </span>
              <span>
                <strong className="font-semibold text-[#38263D]">
                  {formatCount(profile.followingCount)}
                </strong>{" "}
                <span>Following</span>
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#817382]">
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

      {compareOpen && compareTarget && (
        <section
          aria-labelledby="profile-compare-heading"
          className="rounded-2xl border border-[#D6A8C4] bg-white p-5 shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3
              id="profile-compare-heading"
              className="flex items-center gap-2 text-sm font-semibold text-[#5B3765]"
            >
              <GitCompare className="h-4 w-4 text-[#9E6899]" />
              Side-by-Side Account Comparison
            </h3>

            <label className="flex items-center gap-2 text-xs text-[#817382]">
              <span>Compare with:</span>
              <select
                value={compareTarget.id}
                onChange={(e) => setCompareWithId(e.target.value)}
                className="rounded-lg border border-[#EADCE7] bg-[#FBF7FA] px-2.5 py-1 text-xs text-[#38263D] focus:border-[#9E6899] focus:outline-none"
              >
                {otherProfiles.map((candidate) => (
                  <option key={candidate.id} value={candidate.id}>
                    @{candidate.username} ({candidate.displayName})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {[profile, compareTarget].map((acct) => (
              <div
                key={acct.id}
                className="rounded-xl border border-[#EADCE7] bg-[#FBF7FA] p-3.5 text-xs"
              >
                <div className="flex items-center gap-2.5">
                  <EchoAvatar
                    src={acct.avatar}
                    alt={acct.displayName}
                    size="sm"
                    verificationStatus={acct.verificationStatus}
                  />
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-[#38263D]">
                      {acct.displayName}
                    </p>
                    <p className="truncate font-mono text-[#5B3765]">
                      @{acct.username}
                    </p>
                  </div>
                </div>
                <dl className="mt-3 space-y-1.5 text-[#38263D]">
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#817382]">Verification</dt>
                    <dd className="capitalize font-medium text-[#38263D]">
                      {acct.verificationStatus}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#817382]">Account Status</dt>
                    <dd className="font-medium text-[#38263D]">
                      {ACCOUNT_STATUS_STYLES[acct.accountStatus].label}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#817382]">Joined</dt>
                    <dd className="font-medium text-[#38263D]">
                      {formatEchoDate(acct.joinedDate)}
                    </dd>
                  </div>
                  <div className="flex justify-between gap-2">
                    <dt className="text-[#817382]">Followers / Following</dt>
                    <dd className="font-medium text-[#38263D]">
                      {formatCount(acct.followerCount)} /{" "}
                      {formatCount(acct.followingCount)}
                    </dd>
                  </div>
                </dl>
                <p className="mt-2.5 border-t border-[#EADCE7] pt-2 text-[11px] leading-relaxed text-[#817382]">
                  {acct.bio}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {profile.privacySettings && profile.privacySettings.length > 0 && (
        <PrivacySettings
          missionId={profile.missionId}
          profileId={profile.id}
          profileUsername={profile.username}
          settings={profile.privacySettings}
        />
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-[#5B3765]">
          Posts by {profile.displayName} ({userPosts.length})
        </h3>
        {userPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#D6A8C4] bg-white p-8 text-center text-sm text-[#817382]">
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
