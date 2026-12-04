"use client";

import { useSyncExternalStore } from "react";
import {
  Ban,
  Camera,
  CheckCircle2,
  Flag,
  HeartHandshake,
  ShieldCheck,
} from "lucide-react";
import type {
  SimulatedConversation,
  SimulatedProfile,
} from "@/features/echo/types/echo.types";
import type { SourceInvestigationSummary } from "@/features/echo/types/investigation.types";
import type { EchoClue } from "@/types/investigation";
import { ConversationList } from "./ConversationList";
import { ConversationView } from "./ConversationView";

interface MessageConversationProps {
  missionId: string;
  missionTitle: string;
  conversations: readonly SimulatedConversation[];
  selectedConversationId: string | null;
  focalProfileId: string;
  profileMap: ReadonlyMap<string, SimulatedProfile>;
  mobileThreadOpen: boolean;
  collectingClueId?: string | null;
  getMessageSummary?: (messageId: string) => SourceInvestigationSummary;
  onSelectConversation: (conversationId: string) => void;
  onBackToList: () => void;
  onOpenProfile: (profileId: string) => void;
  onCollectClue?: (
    sourceType: EchoClue["sourceType"],
    sourceId: string,
    clueId: string
  ) => void | Promise<unknown>;
  onOpenDashboard?: () => void;
}

type SafetyActionType = "preserved" | "blocked" | "reported" | "supported";

const SAFETY_STORAGE_PREFIX = "echo:safety-actions:v1:";
const listeners = new Set<() => void>();
const snapshotCache = new Map<
  string,
  { raw: string | null; value: SafetyActionType[] }
>();
const EMPTY_ACTIONS: SafetyActionType[] = [];

function emitSafetyChange(): void {
  for (const listener of listeners) {
    listener();
  }
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith(SAFETY_STORAGE_PREFIX)) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function getStorageKey(missionId: string, conversationId: string): string {
  return `${SAFETY_STORAGE_PREFIX}${missionId}:${conversationId}`;
}

const VALID_ACTIONS = new Set<SafetyActionType>([
  "preserved",
  "blocked",
  "reported",
  "supported",
]);

function getClientActions(
  missionId: string,
  conversationId: string
): SafetyActionType[] {
  if (!conversationId) return EMPTY_ACTIONS;
  const key = getStorageKey(missionId, conversationId);
  let raw: string | null = null;
  if (typeof window !== "undefined") {
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      raw = null;
    }
  }

  const cached = snapshotCache.get(key);
  if (cached && cached.raw === raw) {
    return cached.value;
  }

  let parsed: SafetyActionType[] = [];
  if (raw) {
    try {
      const arr = JSON.parse(raw) as unknown;
      if (Array.isArray(arr)) {
        parsed = arr.filter(
          (item): item is SafetyActionType =>
            typeof item === "string" && VALID_ACTIONS.has(item as SafetyActionType)
        );
      }
    } catch {
      parsed = [];
    }
  }

  snapshotCache.set(key, { raw, value: parsed });
  return parsed;
}

const ACTION_EXPLANATIONS: Record<SafetyActionType, string> = {
  preserved:
    "Evidence preserved: Keeping uncropped screenshots with usernames and timestamps creates a reliable record without engaging the sender.",
  blocked:
    "Account blocked: Blocking stops further unwanted direct messages and alt-account noise from reaching you.",
  reported:
    "Harassment report logged: Platform safety reports flag coercive threats and mute evasion for moderation review.",
  supported:
    "Trusted support contacted: Sharing what happened with a trusted mentor, advisor, or friend helps you stay supported and safe.",
};

export function MessageConversation({
  missionId,
  missionTitle,
  conversations,
  selectedConversationId,
  focalProfileId,
  profileMap,
  mobileThreadOpen,
  collectingClueId,
  getMessageSummary,
  onSelectConversation,
  onBackToList,
  onOpenProfile,
  onCollectClue,
  onOpenDashboard,
}: MessageConversationProps) {
  const activeConversation =
    conversations.find((c) => c.id === selectedConversationId) ?? null;

  const activeConvId = activeConversation?.id ?? "";

  const activeActions = useSyncExternalStore(
    subscribe,
    () => getClientActions(missionId, activeConvId),
    () => EMPTY_ACTIONS
  );

  const toggleSafetyAction = (action: SafetyActionType) => {
    if (typeof window === "undefined" || !activeConvId) return;
    const key = getStorageKey(missionId, activeConvId);
    const next = new Set(getClientActions(missionId, activeConvId));
    if (next.has(action)) {
      next.delete(action);
    } else {
      next.add(action);
    }
    try {
      window.localStorage.setItem(key, JSON.stringify([...next]));
    } catch {
      // Ignore storage errors safely
    }
    emitSafetyChange();
  };

  const hasHarmfulThread = Boolean(
    activeConversation?.messages.some((m) => m.investigatable)
  );
  const supportConversation = conversations.find((c) =>
    c.title.toLowerCase().includes("support")
  );
  const activeSet = new Set(activeActions);

  return (
    <section aria-labelledby="messages-heading" className="space-y-4">
      <div>
        <h2 id="messages-heading" className="text-lg font-semibold text-white">
          Direct Messages
        </h2>
        <p className="text-xs text-slate-400">
          Fictional archived message threads for{" "}
          <span className="text-slate-200">{missionTitle}</span>
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-12">
        <div
          className={`md:col-span-5 ${
            mobileThreadOpen ? "hidden md:block" : "block"
          }`}
        >
          <ConversationList
            conversations={conversations}
            selectedConversationId={selectedConversationId}
            focalProfileId={focalProfileId}
            profileMap={profileMap}
            onSelectConversation={onSelectConversation}
          />
        </div>

        <div
          className={`space-y-3 md:col-span-7 ${
            mobileThreadOpen ? "block" : "hidden md:block"
          }`}
        >
          <ConversationView
            conversation={activeConversation}
            focalProfileId={focalProfileId}
            profileMap={profileMap}
            collectingClueId={collectingClueId}
            getMessageSummary={getMessageSummary}
            onCollectClue={onCollectClue}
            onOpenDashboard={onOpenDashboard}
            onBackToList={onBackToList}
            onOpenProfile={onOpenProfile}
          />

          {activeConversation && hasHarmfulThread && (
            <div
              data-echo-safety-actions={activeConversation.id}
              className="rounded-2xl border border-slate-800/90 bg-slate-900/80 p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-violet-300">
                  <ShieldCheck className="h-4 w-4" />
                  Digital Boundary Protective Actions
                </p>
                <span className="text-[11px] text-slate-400">
                  Safe, non-confrontational steps
                </span>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={activeSet.has("preserved")}
                  onClick={() => toggleSafetyAction("preserved")}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    activeSet.has("preserved")
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-700 bg-slate-950/80 text-slate-200 hover:border-violet-500/40"
                  }`}
                >
                  <Camera className="h-3.5 w-3.5" />
                  <span>Preserve Evidence</span>
                </button>

                <button
                  type="button"
                  aria-pressed={activeSet.has("blocked")}
                  onClick={() => toggleSafetyAction("blocked")}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    activeSet.has("blocked")
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-700 bg-slate-950/80 text-slate-200 hover:border-violet-500/40"
                  }`}
                >
                  <Ban className="h-3.5 w-3.5" />
                  <span>Mute / Block</span>
                </button>

                <button
                  type="button"
                  aria-pressed={activeSet.has("reported")}
                  onClick={() => toggleSafetyAction("reported")}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    activeSet.has("reported")
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-700 bg-slate-950/80 text-slate-200 hover:border-violet-500/40"
                  }`}
                >
                  <Flag className="h-3.5 w-3.5" />
                  <span>Report Harassment</span>
                </button>

                <button
                  type="button"
                  aria-pressed={activeSet.has("supported")}
                  onClick={() => {
                    toggleSafetyAction("supported");
                    if (
                      supportConversation &&
                      supportConversation.id !== activeConversation.id
                    ) {
                      onSelectConversation(supportConversation.id);
                    }
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400 ${
                    activeSet.has("supported")
                      ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                      : "border-slate-700 bg-slate-950/80 text-slate-200 hover:border-violet-500/40"
                  }`}
                >
                  <HeartHandshake className="h-3.5 w-3.5" />
                  <span>Seek Trusted Support</span>
                </button>
              </div>

              {activeActions.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-slate-800/80 pt-3">
                  {activeActions.map((action) => (
                    <li
                      key={action}
                      className="flex items-start gap-2 text-xs text-emerald-200"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{ACTION_EXPLANATIONS[action]}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
