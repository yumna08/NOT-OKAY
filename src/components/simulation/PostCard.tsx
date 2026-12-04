"use client";

import { CheckCircle2, Heart, MessageCircle, Search } from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedPost,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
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
  const firstComment = post.comments[0];
  const firstCommentAuthor = firstComment
    ? profileMap.get(firstComment.authorId)
    : undefined;

  return (
    <article
      data-echo-source-type="post"
      data-echo-source-id={post.id}
      data-echo-investigatable={String(post.investigatable)}
      className="rounded-2xl border border-slate-800/90 bg-slate-900/75 p-4 transition-colors hover:border-slate-700/90 sm:p-5"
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
            className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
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
              className="group flex flex-wrap items-baseline gap-x-1.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              <span className="truncate text-sm font-semibold text-slate-50 group-hover:text-violet-300">
                {author?.displayName ?? "Unknown Account"}
              </span>
              <span className="truncate text-xs text-slate-400">
                @{author?.username ?? post.authorId}
              </span>
            </button>
            <time
              dateTime={post.timestamp}
              className="block text-xs text-slate-500"
            >
              {formatEchoTimestamp(post.timestamp)}
            </time>
          </div>
        </div>

        {post.investigatable && (
          <span
            title={
              investigationSummary?.allCollected
                ? "All clues from this post have been collected"
                : "Open this post to investigate available clue leads"
            }
            className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
              investigationSummary?.allCollected
                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                : "border-violet-500/35 bg-violet-500/15 text-violet-200"
            }`}
          >
            {investigationSummary?.allCollected ? (
              <>
                <CheckCircle2 className="h-3 w-3" />
                <span>Collected</span>
              </>
            ) : (
              <>
                <Search className="h-3 w-3" />
                <span>Inspectable</span>
              </>
            )}
          </span>
        )}
      </div>

      <button
        type="button"
        onClick={() => onOpenPost(post.id)}
        className="mt-3 block w-full text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
      >
        <p className="text-sm leading-relaxed text-slate-100 sm:text-[15px]">
          {post.content}
        </p>

        {post.image && (
          <div className="mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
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

      <div className="mt-3.5 flex items-center justify-between border-t border-slate-800/80 pt-3 text-xs text-slate-400">
        <div className="flex items-center gap-4">
          <span className="inline-flex items-center gap-1.5 text-slate-300">
            <Heart className="h-4 w-4 text-rose-400/80" />
            <span>{formatCount(post.likesCount)}</span>
          </span>
          <button
            type="button"
            onClick={() => onOpenPost(post.id)}
            className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-0.5 text-slate-300 transition-colors hover:bg-slate-800 hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <MessageCircle className="h-4 w-4 text-blue-400/80" />
            <span>
              {post.comments.length}{" "}
              {post.comments.length === 1 ? "comment" : "comments"}
            </span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => onOpenPost(post.id)}
          className="font-medium text-violet-300 hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
        >
          Open post →
        </button>
      </div>

      {firstComment && (
        <button
          type="button"
          onClick={() => onOpenPost(post.id)}
          className="mt-3 block w-full rounded-xl border border-slate-800/80 bg-slate-950/60 p-3 text-left transition-colors hover:border-slate-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
        >
          <p className="text-xs text-slate-400">
            <span className="font-semibold text-slate-200">
              {firstCommentAuthor?.displayName ?? "Commenter"}
            </span>{" "}
            @{firstCommentAuthor?.username ?? firstComment.authorId}
          </p>
          <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-slate-300">
            {firstComment.content}
          </p>
          {post.comments.length > 1 && (
            <p className="mt-1.5 text-[11px] font-medium text-violet-300">
              View all {post.comments.length} comments
            </p>
          )}
        </button>
      )}
    </article>
  );
}
