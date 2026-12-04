"use client";

import { CheckCircle2, Search } from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedMessage,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import type { EchoClue } from "@/types/investigation";
import { EchoAvatar } from "./EchoAvatar";
import { formatEchoTimestamp } from "./format";
import { SourceInvestigationBox } from "./SourceInvestigationBox";

interface MessageBubbleProps {
  message: SimulatedMessage;
  sender: SimulatedProfile | undefined;
  isFocalSender: boolean;
  investigationSummary?: SourceInvestigationSummary;
  collectingClueId?: string | null;
  onCollectClue?: (
    sourceType: EchoClue["sourceType"],
    sourceId: string,
    clueId: string
  ) => void | Promise<unknown>;
  onOpenDashboard?: () => void;
}

export function MessageBubble({
  message,
  sender,
  isFocalSender,
  investigationSummary,
  collectingClueId,
  onCollectClue,
  onOpenDashboard,
}: MessageBubbleProps) {
  return (
    <div
      data-echo-source-type="message"
      data-echo-source-id={message.id}
      data-echo-investigatable={String(message.investigatable)}
      className={`flex gap-2.5 ${isFocalSender ? "flex-row-reverse" : "flex-row"}`}
    >
      <div className="mt-1 shrink-0">
        <EchoAvatar
          src={sender?.avatar ?? "/images/echo/avatar-blue.svg"}
          alt={sender?.displayName ?? "Participant"}
          size="sm"
          verificationStatus={sender?.verificationStatus}
        />
      </div>

      <div
        className={`flex max-w-[82%] flex-col sm:max-w-[75%] ${
          isFocalSender ? "items-end" : "items-start"
        }`}
      >
        <div className="mb-1 flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
          <span className="font-medium text-slate-200">
            {sender?.displayName ?? message.senderId}
          </span>
          <time dateTime={message.timestamp}>
            {formatEchoTimestamp(message.timestamp)}
          </time>
        </div>

        <div
          className={`rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
            isFocalSender
              ? "rounded-tr-xs bg-gradient-to-br from-violet-600 to-blue-600 text-white"
              : "rounded-tl-xs border border-slate-800 bg-slate-900 text-slate-100"
          }`}
        >
          <p>{message.content}</p>
          {message.investigatable && (
            <div className="mt-2 flex items-center gap-1 text-[11px] font-medium text-violet-200">
              {investigationSummary?.allCollected ? (
                <>
                  <CheckCircle2 className="h-3 w-3 text-emerald-300" />
                  <span className="text-emerald-200">Evidence collected</span>
                </>
              ) : (
                <>
                  <Search className="h-3 w-3" />
                  <span>Inspectable message</span>
                </>
              )}
            </div>
          )}
        </div>

        {message.investigatable &&
          investigationSummary?.isInvestigatable &&
          onCollectClue && (
            <div className="mt-2 w-full">
              <SourceInvestigationBox
                key={message.id}
                summary={investigationSummary}
                label="Investigate Message"
                compact
                collectingClueId={collectingClueId}
                onCollectClue={onCollectClue}
                onOpenDashboard={onOpenDashboard}
              />
            </div>
          )}
      </div>
    </div>
  );
}
