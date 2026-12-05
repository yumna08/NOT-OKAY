"use client";

import type {
  SimulatedConversation,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import { EchoAvatar } from "./EchoAvatar";
import { formatEchoTimestamp } from "./format";

interface ConversationListProps {
  conversations: readonly SimulatedConversation[];
  selectedConversationId: string | null;
  focalProfileId: string;
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  onSelectConversation: (conversationId: string) => void;
}

export function ConversationList({
  conversations,
  selectedConversationId,
  focalProfileId,
  profileMap,
  onSelectConversation,
}: ConversationListProps) {
  if (conversations.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#D6A8C4] bg-white p-6 text-center text-sm text-[#817382]">
        No simulated conversations in this mission.
      </div>
    );
  }

  return (
    <ul className="space-y-2" aria-label="Direct message conversations">
      {conversations.map((conv) => {
        const otherId =
          conv.participantIds.find((id) => id !== focalProfileId) ??
          conv.participantIds[0];
        const otherProfile = profileMap.get(otherId);
        const lastMessage = conv.messages[conv.messages.length - 1];
        const isSelected = conv.id === selectedConversationId;
        const hasInvestigatable = conv.messages.some((m) => m.investigatable);

        return (
          <li key={conv.id}>
            <button
              type="button"
              onClick={() => onSelectConversation(conv.id)}
              aria-current={isSelected ? "true" : undefined}
              className={`flex w-full items-start gap-3 rounded-2xl border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5B3765] ${
                isSelected
                  ? "border-[#5B3765] bg-[#F7EDF3]"
                  : "border-[#EADCE7] bg-white hover:border-[#BA88AE] hover:bg-[#FBF7FA]"
              }`}
            >
              <EchoAvatar
                src={otherProfile?.avatar ?? "/images/echo/avatar-blue.svg"}
                alt={otherProfile?.displayName ?? conv.title}
                size="md"
                verificationStatus={otherProfile?.verificationStatus}
              />

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-semibold text-[#38263D]">
                    {otherProfile?.displayName ?? conv.title}
                  </p>
                  {lastMessage && (
                    <time
                      dateTime={lastMessage.timestamp}
                      className="shrink-0 text-[11px] text-[#817382]"
                    >
                      {formatEchoTimestamp(lastMessage.timestamp).replace(
                        " UTC",
                        ""
                      )}
                    </time>
                  )}
                </div>

                <p className="truncate text-xs text-[#817382]">
                  @{otherProfile?.username ?? otherId}
                </p>

                {lastMessage && (
                  <p className="mt-1.5 line-clamp-2 text-xs text-[#38263D]/85">
                    {lastMessage.content}
                  </p>
                )}

                <div className="mt-2 flex items-center justify-between text-[11px] text-[#817382]">
                  <span>{conv.messages.length} messages</span>
                  {hasInvestigatable && (
                    <span
                      className="h-2 w-2 rounded-full bg-[#9E6899]"
                      title="Contains inspectable messages"
                    />
                  )}
                </div>
              </div>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
