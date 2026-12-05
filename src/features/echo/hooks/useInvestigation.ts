"use client";

import {
  useCallback,
  useEffect,
  useState,
  useSyncExternalStore,
} from "react";
import { revealCollectedClueAction } from "@/app/play/[caseId]/simulation/actions";
import type { ApiResponse } from "@/types/api";
import type {
  DiscoveredClue,
  EchoClue,
  InvestigationProgress,
  PublicClueLead,
} from "@/types/investigation";
import {
  buildClientSourceSummary,
  buildEmptyClientProgress,
  getClientInvestigationProgress,
  getClientMissionStorageKey,
  resetClientInvestigation,
  saveClientDiscoveredClue,
} from "../services/investigation.client";
import type {
  CollectClueResult,
  SourceInvestigationSummary,
} from "../types/investigation.types";

const listeners = new Set<() => void>();
const clientSnapshotCache = new Map<
  string,
  { raw: string | null; leadCount: number; value: InvestigationProgress }
>();
const serverSnapshotCache = new Map<string, InvestigationProgress>();

function emitInvestigationChange(): void {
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

  const handleStorage = (event: StorageEvent) => {
    if (!event.key || event.key.startsWith("echo:investigation:v1:")) {
      listener();
    }
  };
  window.addEventListener("storage", handleStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", handleStorage);
  };
}

function getServerSnapshot(
  missionId: string,
  totalClues: number
): InvestigationProgress {
  const cacheKey = `${missionId}:${totalClues}`;
  const existing = serverSnapshotCache.get(cacheKey);
  if (existing) return existing;
  const created = buildEmptyClientProgress(missionId, totalClues);
  serverSnapshotCache.set(cacheKey, created);
  return created;
}

function getClientSnapshot(
  missionId: string,
  clueLeads: readonly PublicClueLead[]
): InvestigationProgress {
  const key = getClientMissionStorageKey(missionId);
  let raw: string | null = null;
  if (typeof window !== "undefined") {
    try {
      raw = window.localStorage.getItem(key);
    } catch {
      raw = null;
    }
  }

  const cached = clientSnapshotCache.get(missionId);
  if (cached && cached.raw === raw && cached.leadCount === clueLeads.length) {
    return cached.value;
  }

  const next = getClientInvestigationProgress(missionId, clueLeads);
  clientSnapshotCache.set(missionId, {
    raw,
    leadCount: clueLeads.length,
    value: next,
  });
  return next;
}

interface RemoteProgressState {
  missionId: string;
  authenticated: boolean;
  progress: InvestigationProgress;
}

export interface UseInvestigationResult {
  progress: InvestigationProgress;
  collectingClueId: string | null;
  lastFeedback: {
    id: number;
    missionId: string;
    status: CollectClueResult["status"];
    message: string;
  } | null;
  dismissFeedback: () => void;
  getSourceSummary: (
    sourceType: EchoClue["sourceType"],
    sourceId: string
  ) => SourceInvestigationSummary;
  collectSourceClue: (
    sourceType: EchoClue["sourceType"],
    sourceId: string,
    clueId: string
  ) => Promise<CollectClueResult>;
  resetProgress: () => void;
}

export function useInvestigation(
  missionId: string,
  clueLeads: readonly PublicClueLead[]
): UseInvestigationResult {
  const localProgress = useSyncExternalStore(
    subscribe,
    () => getClientSnapshot(missionId, clueLeads),
    () => getServerSnapshot(missionId, clueLeads.length)
  );

  const [remoteState, setRemoteState] = useState<RemoteProgressState | null>(
    null
  );
  const [collectingClueId, setCollectingClueId] = useState<string | null>(null);
  const [feedback, setFeedback] =
    useState<UseInvestigationResult["lastFeedback"]>(null);

  useEffect(() => {
    let cancelled = false;

    async function syncAuthenticatedProgress() {
      try {
        const sessionRes = await fetch("/api/auth/session", {
          cache: "no-store",
        });
        if (!sessionRes.ok) return;
        const sessionJson = (await sessionRes.json()) as ApiResponse<{
          authenticated: boolean;
          user: { isGuest?: boolean } | null;
        }>;
        if (
          cancelled ||
          !sessionJson.data?.authenticated ||
          sessionJson.data.user?.isGuest
        ) {
          return;
        }

        // Safely migrate any pre-existing localStorage clues for guest-eligible Mission 01
        if (missionId === "mission-01") {
          const localSnapshot = getClientInvestigationProgress(
            missionId,
            clueLeads
          );
          if (localSnapshot.discoveredClueIds.length > 0) {
            const syncRes = await fetch("/api/progress", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                missionId,
                clueIds: localSnapshot.discoveredClueIds,
              }),
            });
            if (syncRes.ok) {
              resetClientInvestigation(missionId, clueLeads);
            }
          }
        }

        const progressRes = await fetch(
          `/api/progress?missionId=${encodeURIComponent(missionId)}`,
          { cache: "no-store" }
        );
        if (!progressRes.ok || cancelled) return;

        const progressJson = (await progressRes.json()) as ApiResponse<{
          missions: Array<{
            missionId: string;
            investigation: InvestigationProgress;
          }>;
        }>;
        const missionEntry = progressJson.data?.missions.find(
          (m) => m.missionId === missionId
        );
        if (!cancelled && missionEntry) {
          setRemoteState({
            missionId,
            authenticated: true,
            progress: missionEntry.investigation,
          });
        }
      } catch {
        // Keep local fallback intact if offline or backend tables not yet migrated
      }
    }

    void syncAuthenticatedProgress();

    return () => {
      cancelled = true;
    };
  }, [missionId, clueLeads]);

  const isRemoteActive =
    remoteState !== null &&
    remoteState.authenticated &&
    remoteState.missionId === missionId;
  const progress = isRemoteActive ? remoteState.progress : localProgress;

  const lastFeedback =
    feedback && feedback.missionId === missionId ? feedback : null;

  const getSourceSummary = useCallback(
    (sourceType: EchoClue["sourceType"], sourceId: string) =>
      buildClientSourceSummary(
        missionId,
        sourceType,
        sourceId,
        clueLeads,
        progress
      ),
    [missionId, clueLeads, progress]
  );

  const collectSourceClue = useCallback(
    async (
      sourceType: EchoClue["sourceType"],
      sourceId: string,
      clueId: string
    ): Promise<CollectClueResult> => {
      const existing = progress.discoveredClues.find(
        (item) => item.clueId === clueId
      );

      if (existing) {
        const duplicateResult: CollectClueResult = {
          status: "already_discovered",
          message: "You have already collected this clue.",
          clue: existing,
          progress,
        };
        setFeedback({
          id: Date.now(),
          missionId,
          status: duplicateResult.status,
          message: duplicateResult.message,
        });
        return duplicateResult;
      }

      setCollectingClueId(clueId);
      try {
        if (isRemoteActive) {
          const apiRes = await fetch("/api/progress/clues", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              missionId,
              sourceType,
              sourceId,
              clueId,
            }),
          });
          const json = (await apiRes.json()) as ApiResponse<{
            status: "newly_collected" | "already_discovered";
            message: string;
            clue: DiscoveredClue;
            progress: InvestigationProgress;
          }>;

          if (!apiRes.ok || !json.data) {
            const errorResult: CollectClueResult = {
              status: "invalid",
              message:
                json.error?.message ??
                "Clue does not belong to this mission source.",
              clue: null,
              progress,
            };
            setFeedback({
              id: Date.now(),
              missionId,
              status: errorResult.status,
              message: errorResult.message,
            });
            return errorResult;
          }

          setRemoteState({
            missionId,
            authenticated: true,
            progress: json.data.progress,
          });
          const remoteResult: CollectClueResult = {
            status: json.data.status,
            message: json.data.message,
            clue: json.data.clue,
            progress: json.data.progress,
          };
          setFeedback({
            id: Date.now(),
            missionId,
            status: remoteResult.status,
            message: remoteResult.message,
          });
          return remoteResult;
        }

        const response = await revealCollectedClueAction(
          missionId,
          sourceType,
          sourceId,
          clueId
        );

        if (!response.ok || !response.clue) {
          const invalidResult: CollectClueResult = {
            status: "invalid",
            message:
              response.error ?? "Clue does not belong to this mission source.",
            clue: null,
            progress: getClientInvestigationProgress(missionId, clueLeads),
          };
          setFeedback({
            id: Date.now(),
            missionId,
            status: invalidResult.status,
            message: invalidResult.message,
          });
          return invalidResult;
        }

        const saved = saveClientDiscoveredClue(
          missionId,
          clueLeads,
          response.clue
        );
        emitInvestigationChange();
        setFeedback({
          id: Date.now(),
          missionId,
          status: saved.status,
          message: saved.message,
        });
        return saved;
      } finally {
        setCollectingClueId((prev) => (prev === clueId ? null : prev));
      }
    },
    [missionId, clueLeads, progress, isRemoteActive]
  );

  const resetProgress = useCallback(() => {
    if (isRemoteActive) {
      setFeedback({
        id: Date.now(),
        missionId,
        status: "invalid",
        message:
          "Account-synced progress cannot be cleared locally while signed in.",
      });
      return;
    }
    resetClientInvestigation(missionId, clueLeads);
    emitInvestigationChange();
    setFeedback(null);
  }, [missionId, clueLeads, isRemoteActive]);

  const dismissFeedback = useCallback(() => {
    setFeedback(null);
  }, []);

  return {
    progress,
    collectingClueId,
    lastFeedback,
    dismissFeedback,
    getSourceSummary,
    collectSourceClue,
    resetProgress,
  };
}
