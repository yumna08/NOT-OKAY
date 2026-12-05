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
          <h2 id="feed-heading" className="text-lg font-bold text-[#38263D]">
            EchoSpace Feed
          </h2>
          <p className="text-xs text-[#817382]">
            Simulated community stream for{" "}
            <span className="font-medium text-[#5B3765]">{missionTitle}</span>
          </p>
        </div>
        <span className="rounded-full border border-[#EADCE7] bg-white px-3 py-1 font-mono text-xs font-medium text-[#5B3765]">
          {filteredPosts.length}{" "}
          {filteredPosts.length === 1 ? "post" : "posts"}
        </span>
      </div>

      {filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#D6A8C4] bg-white p-8 text-center">
          <p className="text-sm font-medium text-[#38263D]">
            No posts match your current filter.
          </p>
          <p className="mt-1 text-xs text-[#817382]">
            Try clearing the filter or exploring profiles and conversations in
            this mission.
          </p>
          {normalizedQuery && (
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#5B3765] px-3.5 py-2 text-xs font-medium text-white hover:bg-[#9E6899] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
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
