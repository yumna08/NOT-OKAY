"use client";

import { Compass, ShieldAlert, TrendingUp, Users } from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  PublicEchoMission,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { EchoAvatar } from "./EchoAvatar";
import { PostCard } from "./PostCard";

interface ExploreViewProps {
  mission: PublicEchoMission;
  trendingTopics: readonly string[];
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  getPostSummary?: (postId: string) => SourceInvestigationSummary;
  onOpenProfile: (profileId: string) => void;
  onOpenPost: (postId: string) => void;
  onSelectTopic: (topic: string) => void;
}

export function ExploreView({
  mission,
  trendingTopics,
  profileMap,
  getPostSummary,
  onOpenProfile,
  onOpenPost,
  onSelectTopic,
}: ExploreViewProps) {
  const flaggedProfiles = mission.profiles.filter(
    (p) => p.accountStatus === "flagged_review"
  );
  const highlightedPosts = mission.posts.slice(0, 3);

  return (
    <section aria-labelledby="explore-heading" className="space-y-6">
      <div>
        <h2
          id="explore-heading"
          className="flex items-center gap-2 text-lg font-semibold text-white"
        >
          <Compass className="h-5 w-5 text-violet-400" />
          Explore {mission.title}
        </h2>
        <p className="mt-0.5 text-xs text-slate-400">
          Discover fictional profiles, trending topics, and notable account
          activity within this mission.
        </p>
      </div>

      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <TrendingUp className="h-4 w-4 text-blue-400" />
          Trending Fictional Topics
        </h3>
        <div className="mt-3 flex flex-wrap gap-2">
          {trendingTopics.map((topic) => (
            <button
              key={topic}
              type="button"
              onClick={() => onSelectTopic(topic)}
              className="rounded-xl border border-slate-800 bg-slate-950/80 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-violet-500/40 hover:bg-violet-500/10 hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              {topic}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 sm:p-5">
        <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Users className="h-4 w-4 text-violet-400" />
          Fictional Profiles ({mission.profiles.length})
        </h3>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {mission.profiles.map((profile) => (
            <button
              key={profile.id}
              type="button"
              onClick={() => onOpenProfile(profile.id)}
              className="flex items-start gap-3 rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-left transition-colors hover:border-violet-500/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              <EchoAvatar
                src={profile.avatar}
                alt={profile.displayName}
                size="md"
                verificationStatus={profile.verificationStatus}
              />
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-white">
                  {profile.displayName}
                </p>
                <p className="truncate text-xs text-slate-400">
                  @{profile.username}
                </p>
                <p className="mt-1 line-clamp-2 text-xs text-slate-300">
                  {profile.bio}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {flaggedProfiles.length > 0 && (
        <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-4 sm:p-5">
          <h3 className="flex items-center gap-2 text-sm font-semibold text-rose-200">
            <ShieldAlert className="h-4 w-4" />
            Notable Account Activity
          </h3>
          <p className="mt-1 text-xs text-rose-100/80">
            These simulated accounts have review flags or unusual activity worth
            examining:
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            {flaggedProfiles.map((profile) => (
              <button
                key={profile.id}
                type="button"
                onClick={() => onOpenProfile(profile.id)}
                className="rounded-xl border border-rose-400/35 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-slate-900"
              >
                Inspect @{profile.username}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3">
        <h3 className="text-sm font-semibold text-slate-200">
          Highlighted Mission Posts
        </h3>
        {highlightedPosts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-6 text-center text-sm text-slate-400">
            No highlighted posts in this mission.
          </div>
        ) : (
          <div className="space-y-4">
            {highlightedPosts.map((post) => (
              <PostCard
                key={post.id}
                post={post}
                author={profileMap.get(post.authorId)}
                profileMap={profileMap}
                investigationSummary={getPostSummary?.(post.id)}
                onOpenProfile={onOpenProfile}
                onOpenPost={onOpenPost}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
