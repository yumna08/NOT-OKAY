"use client";

import { ArrowLeft, Info, Lock } from "lucide-react";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type {
  SimulatedConversation,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import type { EchoClue } from "@/types/investigation";
import { EchoAvatar } from "./EchoAvatar";
import { MessageBubble } from "./MessageBubble";

interface ConversationViewProps {
  conversation: SimulatedConversation | null;
  focalProfileId: string;
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  collectingClueId?: string | null;
  getMessageSummary?: (messageId: string) => SourceInvestigationSummary;
  onCollectClue?: (
    sourceType: EchoClue["sourceType"],
    sourceId: string,
    clueId: string
  ) => void | Promise<unknown>;
  onOpenDashboard?: () => void;
  onBackToList: () => void;
  onOpenProfile: (profileId: string) => void;
}

export function ConversationView({
  conversation,
  focalProfileId,
  profileMap,
  collectingClueId,
  getMessageSummary,
  onCollectClue,
  onOpenDashboard,
  onBackToList,
  onOpenProfile,
}: ConversationViewProps) {
  if (!conversation) {
    return (
      <div className="flex h-full min-h-80 items-center justify-center rounded-2xl border border-dashed border-[#D6A8C4] bg-white p-8 text-center">
        <div>
          <p className="text-sm font-medium text-[#38263D]">
            Select a conversation to inspect
          </p>
          <p className="mt-1 text-xs text-[#817382]">
            Choose a fictional direct-message thread from the list to read its
            full history.
          </p>
        </div>
      </div>
    );
  }

  const otherParticipantId =
    conversation.participantIds.find((id) => id !== focalProfileId) ??
    conversation.participantIds[0];
  const otherProfile = profileMap.get(otherParticipantId);

  return (
    <div className="flex h-full flex-col overflow-hidden rounded-2xl border border-[#EADCE7] bg-white shadow-xs">
      <div className="flex items-center justify-between gap-3 border-b border-[#EADCE7] bg-[#FBF7FA] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onBackToList}
            aria-label="Back to conversations"
            className="inline-flex items-center justify-center rounded-lg border border-[#EADCE7] bg-white p-1.5 text-[#5B3765] hover:bg-[#F7EDF3] md:hidden"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <button
            type="button"
            onClick={() => otherProfile && onOpenProfile(otherProfile.id)}
            disabled={!otherProfile}
            className="flex min-w-0 items-center gap-2.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765]"
          >
            <EchoAvatar
              src={otherProfile?.avatar ?? "/images/echo/avatar-blue.svg"}
              alt={otherProfile?.displayName ?? conversation.title}
              size="md"
              verificationStatus={otherProfile?.verificationStatus}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-semibold text-[#38263D] hover:text-[#5B3765]">
                {conversation.title}
              </p>
              <p className="truncate text-xs text-[#817382]">
                {otherProfile
                  ? `@${otherProfile.username} · View profile`
                  : "Simulated thread"}
              </p>
            </div>
          </button>
        </div>

        {otherProfile && (
          <button
            type="button"
            onClick={() => onOpenProfile(otherProfile.id)}
            className="hidden shrink-0 rounded-xl border border-[#D6A8C4] bg-white px-3 py-1.5 text-xs font-medium text-[#5B3765] hover:bg-[#F7EDF3] sm:inline-flex"
          >
            Inspect Profile
          </button>
        )}
      </div>

      <div className="flex items-start gap-2 border-b border-[#EADCE7] bg-[#F7EDF3]/70 px-4 py-2.5 text-xs text-[#38263D]">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9E6899]" />
        <span>{conversation.context}</span>
      </div>

      <div className="max-h-[540px] flex-1 space-y-4 overflow-y-auto bg-[#FBF7FA]/55 p-4 sm:p-5">
        {conversation.messages.length === 0 ? (
          <p className="py-10 text-center text-sm text-[#817382]">
            No messages recorded in this thread.
          </p>
        ) : (
          conversation.messages.map((message) => (
            <MessageBubble
              key={message.id}
              message={message}
              sender={profileMap.get(message.senderId)}
              isFocalSender={message.senderId === focalProfileId}
              investigationSummary={getMessageSummary?.(message.id)}
              collectingClueId={collectingClueId}
              onCollectClue={onCollectClue}
              onOpenDashboard={onOpenDashboard}
            />
          ))
        )}
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-[#EADCE7] bg-[#FBF7FA] px-4 py-3 text-xs text-[#817382]">
        <span className="inline-flex items-center gap-1.5">
          <Lock className="h-3.5 w-3.5 text-[#9E6899]" />
          Archived fictional conversation — read-only investigation log
        </span>
        <span>{conversation.messages.length} entries</span>
      </div>
    </div>
  );
}
