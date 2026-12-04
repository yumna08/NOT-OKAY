"use client";

import { RotateCcw } from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedPost,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { PostCard } from "./PostCard";

interface SocialFeedProps {
  missionTitle: string;
  posts: readonly SimulatedPost[];
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  searchQuery: string;
  getPostSummary?: (postId: string) => SourceInvestigationSummary;
  onClearSearch: () => void;
  onOpenProfile: (profileId: string) => void;
  onOpenPost: (postId: string) => void;
}

export function SocialFeed({
  missionTitle,
  posts,
  profileMap,
  searchQuery,
  getPostSummary,
  onClearSearch,
  onOpenProfile,
  onOpenPost,
}: SocialFeedProps) {
  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredPosts = normalizedQuery
    ? posts.filter((post) => {
        const author = profileMap.get(post.authorId);
        const matchesPost = post.content.toLowerCase().includes(normalizedQuery);
        const matchesAuthor =
          author?.displayName.toLowerCase().includes(normalizedQuery) ||
          author?.username.toLowerCase().includes(normalizedQuery);
        const matchesComments = post.comments.some((c) =>
          c.content.toLowerCase().includes(normalizedQuery)
        );
        return matchesPost || matchesAuthor || matchesComments;
      })
    : posts;

  return (
    <section aria-labelledby="feed-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 id="feed-heading" className="text-lg font-semibold text-white">
            EchoSpace Feed
          </h2>
          <p className="text-xs text-slate-400">
            Simulated community stream for{" "}
            <span className="text-slate-200">{missionTitle}</span>
          </p>
        </div>
        <span className="rounded-full border border-slate-800 bg-slate-900 px-3 py-1 text-xs text-slate-300">
          {filteredPosts.length}{" "}
          {filteredPosts.length === 1 ? "post" : "posts"}
        </span>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-800 bg-slate-900/50 p-8 text-center">
          <p className="text-sm font-medium text-slate-200">
            No posts match your current filter.
          </p>
          <p className="mt-1 text-xs text-slate-400">
            Try clearing the filter or exploring profiles and conversations in
            this mission.
          </p>
          {normalizedQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-violet-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset filter
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {filteredPosts.map((post) => (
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
    </section>
  );
}
