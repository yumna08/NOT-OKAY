"use client";

import { useState } from "react";
import { Heart, MessageCircle } from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedPost,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { ClueIndicator } from "./ClueIndicator";
import { EchoAvatar } from "./EchoAvatar";
import { formatCount, formatEchoTimestamp } from "./format";

interface PostCardProps {
  post: SimulatedPost;
  author: SimulatedProfile | undefined;
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  investigationSummary?: SourceInvestigationSummary;
  onOpenProfile: (profileId: string) => void;
  onOpenPost: (postId: string) => void;
}

export function PostCard({
  post,
  author,
  profileMap,
  investigationSummary,
  onOpenProfile,
  onOpenPost,
}: PostCardProps) {
  const [liked, setLiked] = useState(false);
  const firstComment = post.comments[0];
  const firstCommentAuthor = firstComment
    ? profileMap.get(firstComment.authorId)
    : undefined;

  return (
    <article
      data-echo-source-type="post"
      data-echo-source-id={post.id}
      data-echo-investigatable={String(post.investigatable)}
      className="rounded-2xl border border-[#EADCE7] bg-white p-4 shadow-xs transition-colors hover:border-[#BA88AE] sm:p-5"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={() => author && onOpenProfile(author.id)}
            disabled={!author}
            aria-label={
              author ? `Open profile for ${author.displayName}` : "Author"
            }
            className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
          >
            <EchoAvatar
              src={author?.avatar ?? "/images/echo/avatar-blue.svg"}
              alt={author?.displayName ?? "Fictional user"}
              size="md"
              verificationStatus={author?.verificationStatus}
            />
          </button>

          <div className="min-w-0">
            <button
              type="button"
              onClick={() => author && onOpenProfile(author.id)}
              disabled={!author}
              className="group flex flex-wrap items-baseline gap-x-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
            >
              <span className="truncate text-sm font-semibold text-[#38263D] group-hover:text-[#5B3765]">
                {author?.displayName ?? "Unknown Account"}
              </span>
              <span className="truncate text-xs text-[#817382]">
                @{author?.username ?? post.authorId}
              </span>
            </button>
            <time
              dateTime={post.timestamp}
              className="block text-xs text-[#817382]"
            >
              {formatEchoTimestamp(post.timestamp)}
            </time>
          </div>
        </div>

        <ClueIndicator
          investigatable={post.investigatable}
          collectedCount={investigationSummary?.collectedCount ?? 0}
          totalCount={investigationSummary?.totalSourceClues ?? 0}
        />
      </div>

      <button
        type="button"
        onClick={() => onOpenPost(post.id)}
        className="mt-3 block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
      >
        <p className="text-sm leading-relaxed text-[#38263D] sm:text-[15px]">
          {post.content}
        </p>

        {post.image && (
          <div className="mt-3 overflow-hidden rounded-xl border border-[#EADCE7] bg-[#FBF7FA]">
            {/* Local fictional post asset from /public/images/echo/ */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.image}
              alt={`Attachment on post by ${author?.displayName ?? "fictional user"}`}
              className="h-auto max-h-72 w-full object-contain"
            />
          </div>
        )}
      </button>

      <div className="mt-3.5 flex items-center justify-between border-t border-[#EADCE7] pt-3 text-xs text-[#817382]">
        <div className="flex items-center gap-4">
          <button
            type="button"
            aria-pressed={liked}
            onClick={() => setLiked((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 transition-colors hover:bg-[#F7EDF3] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765] ${
              liked ? "text-rose-700" : "text-[#817382]"
            }`}
          >
            <Heart
              className={`h-4 w-4 ${
                liked ? "fill-rose-500 text-rose-500" : "text-rose-400"
              }`}
            />
            <span>{formatCount(post.likesCount + (liked ? 1 : 0))}</span>
          </button>
          <button
            type="button"
            onClick={() => onOpenPost(post.id)}
            className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-[#817382] transition-colors hover:bg-[#F7EDF3] hover:text-[#5B3765] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
          >
            <MessageCircle className="h-4 w-4 text-[#9E6899]" />
            <span>
              {post.comments.length}{" "}
              {post.comments.length === 1 ? "comment" : "comments"}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenPost(post.id)}
          className="font-semibold text-[#5B3765] hover:text-[#9E6899] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
        >
          Open post →
        </button>
      </div>

      {firstComment && (
        <button
          type="button"
          onClick={() => onOpenPost(post.id)}
          className="mt-3 block w-full rounded-xl border border-[#EADCE7] bg-[#FBF7FA] p-3 text-left transition-colors hover:border-[#D6A8C4] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
        >
          <p className="text-xs text-[#817382]">
            <span className="font-semibold text-[#38263D]">
              {firstCommentAuthor?.displayName ?? "Commenter"}
            </span>{" "}
            @{firstCommentAuthor?.username ?? firstComment.authorId}
          </p>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#38263D]/90">
            {firstComment.content}
          </p>
          {post.comments.length > 1 && (
            <p className="mt-1.5 text-[11px] font-semibold text-[#5B3765]">
              View all {post.comments.length} comments
            </p>
          )}
        </button>
      )}
    </article>
  );
}
