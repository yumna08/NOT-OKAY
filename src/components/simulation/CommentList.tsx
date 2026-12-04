"use client";

import type {
  SimulatedComment,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { EchoAvatar } from "./EchoAvatar";
import { formatEchoTimestamp } from "./format";

interface CommentListProps {
  comments: readonly SimulatedComment[];
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  onOpenProfile: (profileId: string) => void;
}

export function CommentList({
  comments,
  profileMap,
  onOpenProfile,
}: CommentListProps) {
  if (comments.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 px-4 py-6 text-center text-sm text-slate-400">
        No comments on this post yet.
      </div>
    );
  }

  return (
    <ul className="space-y-3" aria-label="Post comments">
      {comments.map((comment) => {
        const author = profileMap.get(comment.authorId);
        return (
          <li
            key={comment.id}
            data-echo-comment-id={comment.id}
            data-echo-investigatable={String(comment.investigatable)}
            className="rounded-xl border border-slate-800/80 bg-slate-950/60 p-3.5"
          >
            <div className="flex items-start gap-3">
              <button
                type="button"
                onClick={() => author && onOpenProfile(author.id)}
                disabled={!author}
                aria-label={
                  author ? `View profile of ${author.displayName}` : "Unknown author"
                }
                className="shrink-0 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
              >
                <EchoAvatar
                  src={author?.avatar ?? "/images/echo/avatar-blue.svg"}
                  alt={author?.displayName ?? "Fictional user"}
                  size="sm"
                  verificationStatus={author?.verificationStatus}
                />
              </button>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
                  <button
                    type="button"
                    onClick={() => author && onOpenProfile(author.id)}
                    disabled={!author}
                    className="flex flex-wrap items-baseline gap-1.5 text-left hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                  >
                    <span className="text-sm font-semibold text-slate-100">
                      {author?.displayName ?? "Unknown User"}
                    </span>
                    <span className="text-xs text-slate-400">
                      @{author?.username ?? comment.authorId}
                    </span>
                  </button>
                  <time
                    dateTime={comment.timestamp}
                    className="text-[11px] text-slate-500"
                  >
                    {formatEchoTimestamp(comment.timestamp)}
                  </time>
                </div>
                <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                  {comment.content}
                </p>
              </div>
            </div>
          </li>
        );
      })}
    </ul>
  );
}
