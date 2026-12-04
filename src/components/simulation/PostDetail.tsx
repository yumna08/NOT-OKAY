"use client";

import { ArrowLeft, CheckCircle2, Heart, MessageCircle, Search } from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedPost,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import type { EchoClue } from "@/types/investigation";
import { CommentList } from "./CommentList";
import { EchoAvatar } from "./EchoAvatar";
import { formatCount, formatEchoTimestamp } from "./format";
import { SourceInvestigationBox } from "./SourceInvestigationBox";

interface PostDetailProps {
  post: SimulatedPost;
  author: SimulatedProfile | undefined;
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  investigationSummary?: SourceInvestigationSummary;
  collectingClueId?: string | null;
  backLabel: string;
  onCollectClue?: (
    sourceType: EchoClue["sourceType"],
    sourceId: string,
    clueId: string
  ) => void | Promise<unknown>;
  onOpenDashboard?: () => void;
  onBack: () => void;
  onOpenProfile: (profileId: string) => void;
}

export function PostDetail({
  post,
  author,
  profileMap,
  investigationSummary,
  collectingClueId,
  backLabel,
  onCollectClue,
  onOpenDashboard,
  onBack,
  onOpenProfile,
}: PostDetailProps) {
  return (
    <section aria-labelledby="post-detail-heading" className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:border-slate-700 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>{backLabel}</span>
        </button>

        {post.investigatable && (
          <span
            data-echo-source-type="post"
            data-echo-source-id={post.id}
            data-echo-investigatable="true"
            className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
              investigationSummary?.allCollected
                ? "border-emerald-500/35 bg-emerald-500/15 text-emerald-200"
                : "border-violet-500/35 bg-violet-500/15 text-violet-200"
            }`}
          >
            {investigationSummary?.allCollected ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Clue Collected</span>
              </>
            ) : (
              <>
                <Search className="h-3.5 w-3.5" />
                <span>Inspectable Post</span>
              </>
            )}
          </span>
        )}
      </div>

      <article
        data-echo-source-type="post"
        data-echo-source-id={post.id}
        data-echo-investigatable={String(post.investigatable)}
        className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-5 sm:p-6"
      >
        <div className="flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => author && onOpenProfile(author.id)}
            disabled={!author}
            className="flex min-w-0 items-center gap-3 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
          >
            <EchoAvatar
              src={author?.avatar ?? "/images/echo/avatar-blue.svg"}
              alt={author?.displayName ?? "Fictional user"}
              size="lg"
              verificationStatus={author?.verificationStatus}
            />
            <div className="min-w-0">
              <h2
                id="post-detail-heading"
                className="truncate text-base font-semibold text-white hover:text-violet-300"
              >
                {author?.displayName ?? "Unknown Account"}
              </h2>
              <p className="truncate text-xs text-slate-400">
                @{author?.username ?? post.authorId}
              </p>
            </div>
          </button>

          {author && (
            <button
              type="button"
              onClick={() => onOpenProfile(author.id)}
              className="shrink-0 rounded-xl border border-slate-700 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-violet-500/40 hover:text-violet-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
            >
              View Profile
            </button>
          )}
        </div>

        <p className="mt-4 text-base leading-relaxed text-slate-100">
          {post.content}
        </p>

        {post.image && (
          <div className="mt-4 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
            {/* Local fictional post asset from /public/images/echo/ */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={post.image}
              alt={`Attachment on post by ${author?.displayName ?? "fictional user"}`}
              className="h-auto max-h-96 w-full object-contain"
            />
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-y border-slate-800/80 py-3 text-xs text-slate-400">
          <time dateTime={post.timestamp}>
            Published {formatEchoTimestamp(post.timestamp)}
          </time>
          <div className="flex items-center gap-4 text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Heart className="h-4 w-4 text-rose-400/80" />
              <span>{formatCount(post.likesCount)} reactions</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MessageCircle className="h-4 w-4 text-blue-400/80" />
              <span>{post.comments.length} comments</span>
            </span>
          </div>
        </div>

        {post.investigatable &&
          investigationSummary?.isInvestigatable &&
          onCollectClue && (
            <div className="mt-4">
              <SourceInvestigationBox
                key={post.id}
                summary={investigationSummary}
                label="Investigate Post"
                collectingClueId={collectingClueId}
                onCollectClue={onCollectClue}
                onOpenDashboard={onOpenDashboard}
              />
            </div>
          )}

        <div className="mt-5 space-y-3">
          <h3 className="text-sm font-semibold text-slate-200">
            Comments ({post.comments.length})
          </h3>
          <CommentList
            comments={post.comments}
            profileMap={profileMap}
            onOpenProfile={onOpenProfile}
          />
        </div>
      </article>
    </section>
  );
}
