"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Lock,
  Radar,
  ShieldAlert,
} from "lucide-react";
import {
  requestGuestMission01HintAction,
  validateGuestMission01PuzzleAction,
} from "@/app/play/[caseId]/puzzles/actions";
import { getClientInvestigationProgress } from "@/features/echo/services/investigation.client";
import type { MissionNavSummary } from "@/features/echo/types/echo.types";
import type {
  DiscoveredClue,
  InvestigationProgress,
  PublicClueLead,
} from "@/types/investigation";
import type { AiHintLevel, AiHintResponse } from "@/types/ai";
import type {
  MissionScoreBreakdown,
  PlayerAchievementItem,
} from "@/types/progression";
import type {
  PublicPuzzle,
  PuzzleHintResponse,
  PuzzleSubmissionResult,
} from "@/types/puzzle";
import { FindTheCluePuzzle } from "./FindTheCluePuzzle";
import { MatchTheActionPuzzle } from "./MatchTheActionPuzzle";
import { MissionCompleteScreen } from "./MissionCompleteScreen";
import { MultipleChoicePuzzle } from "./MultipleChoicePuzzle";
import { PuzzleFeedback } from "./PuzzleFeedback";
import { PuzzleHeader } from "./PuzzleHeader";
import { PuzzleProgress } from "./PuzzleProgress";
import { UnlockRoomPuzzle } from "./UnlockRoomPuzzle";
import {
  PUZZLE_KIND_LABELS,
  type MissionCompletionSummary,
  type PuzzleStageRecord,
} from "./types";

interface PuzzleEngineProps {
  missionId: string;
  missionTitle: string;
  missionDescription: string;
  educationalObjective: string;
  clueLeads: readonly PublicClueLead[];
  initialPuzzles: readonly PublicPuzzle[];
  missionSummaries: readonly MissionNavSummary[];
}

interface SessionResponse {
  data?: {
    authenticated: boolean;
    user: { id: string; isGuest: boolean; totalScore: number } | null;
  };
}

interface MissionDetailResponse {
  data?: {
    id: string;
    accessible: boolean;
    status: string;
    score: number;
    unlockRequirement: string | null;
  };
  error?: { code: string; message: string };
}

interface ProgressResponse {
  data?: {
    totalScore: number;
    missions: Array<{
      missionId: string;
      status: string;
      score: number;
      scoreBreakdown?: MissionScoreBreakdown;
      investigation: InvestigationProgress;
      solvedPuzzleIds: string[];
    }>;
  };
}

interface PuzzleStatusApiResponse {
  data?: {
    puzzle: PublicPuzzle;
    alreadySolved: boolean;
    attemptCount: number;
    usedHintIndices: number[];
    revealedHints?: Record<number, string>;
    missingClueIds: string[];
    missingPrerequisitePuzzleIds: string[];
    explanation?: string;
  };
  error?: { code: string; message: string };
}

interface GuestPuzzleCache {
  solvedIds: string[];
  attemptsById: Record<string, number>;
  pointsById: Record<string, number>;
  explanationsById: Record<string, string>;
  usedHintsById: Record<string, number[]>;
  revealedHintsById: Record<string, Record<number, string>>;
}

const GUEST_PUZZLE_STORAGE_KEY = "echo:guest-puzzles:v1:mission-01";

function readGuestMission01Cache(): GuestPuzzleCache {
  const empty: GuestPuzzleCache = {
    solvedIds: [],
    attemptsById: {},
    pointsById: {},
    explanationsById: {},
    usedHintsById: {},
    revealedHintsById: {},
  };
  if (typeof window === "undefined") return empty;
  try {
    const raw = window.localStorage.getItem(GUEST_PUZZLE_STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw) as Partial<GuestPuzzleCache>;
    return {
      solvedIds: Array.isArray(parsed.solvedIds) ? parsed.solvedIds : [],
      attemptsById: parsed.attemptsById ?? {},
      pointsById: parsed.pointsById ?? {},
      explanationsById: parsed.explanationsById ?? {},
      usedHintsById: parsed.usedHintsById ?? {},
      revealedHintsById: parsed.revealedHintsById ?? {},
    };
  } catch {
    return empty;
  }
}

function writeGuestMission01Cache(cache: GuestPuzzleCache): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_PUZZLE_STORAGE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage restriction errors safely
  }
}

interface PuzzleSubmitApiResponse {
  data?: PuzzleSubmissionResult;
  error?: { code: string; message: string };
}

interface PuzzleHintApiResponse {
  data?: PuzzleHintResponse;
  error?: { code: string; message: string };
}

interface CompleteMissionApiResponse {
  data?: {
    missionId: string;
    alreadyCompleted: boolean;
    bonusAwarded: number;
    missionScore: number;
    totalScore: number;
    unlockedNextMissionId: string | null;
    scoreBreakdown?: MissionScoreBreakdown;
    newlyUnlockedAchievements?: PlayerAchievementItem[];
  };
  error?: { code: string; message: string };
}

function buildInitialStages(
  puzzles: readonly PublicPuzzle[]
): PuzzleStageRecord[] {
  return puzzles.map((puzzle) => ({
    puzzle,
    alreadySolved: false,
    attemptCount: 0,
    usedHintIndices: [],
    revealedHints: {},
    missingClueIds: [...puzzle.requiredClueIds],
    missingPrerequisitePuzzleIds: [...puzzle.prerequisitePuzzleIds],
  }));
}

type EngineSnapshot =
  | {
      kind: "locked";
      authenticated: boolean;
      lockedMessage: string;
    }
  | {
      kind: "ready";
      authenticated: boolean;
      discoveredClues: DiscoveredClue[];
      displayScore: number;
      missionScore: number;
      stages: PuzzleStageRecord[];
      activeIndex: number;
      completionSummary: MissionCompletionSummary | null;
    };

async function fetchEngineSnapshot(params: {
  missionId: string;
  missionTitle: string;
  clueLeads: readonly PublicClueLead[];
  initialPuzzles: readonly PublicPuzzle[];
  missionSummaries: readonly MissionNavSummary[];
}): Promise<EngineSnapshot> {
  const { missionId, missionTitle, clueLeads, initialPuzzles, missionSummaries } =
    params;

  const sessionRes = await fetch("/api/auth/session", {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  const sessionJson = sessionRes.ok
    ? ((await sessionRes.json()) as SessionResponse)
    : null;
  const authed = Boolean(
    sessionJson?.data?.authenticated && !sessionJson.data.user?.isGuest
  );

  const missionRes = await fetch(`/api/missions/${missionId}`, {
    method: "GET",
    credentials: "same-origin",
    cache: "no-store",
  });
  const missionJson = (await missionRes.json()) as MissionDetailResponse;

  if (!missionRes.ok || !missionJson.data?.accessible) {
    return {
      kind: "locked",
      authenticated: authed,
      lockedMessage:
        missionJson.error?.message ??
        missionJson.data?.unlockRequirement ??
        "This mission is currently locked. Complete earlier missions first.",
    };
  }

  if (!authed) {
    if (missionId !== "mission-01") {
      return {
        kind: "locked",
        authenticated: false,
        lockedMessage:
          "Sign in with a player account and complete the prerequisite mission to access these puzzles.",
      };
    }

    const localProgress = getClientInvestigationProgress(missionId, clueLeads);
    const discoveredSet = new Set(localProgress.discoveredClueIds);
    const guestCache = readGuestMission01Cache();
    const validPuzzleIdSet = new Set(initialPuzzles.map((p) => p.id));
    const solvedSet = new Set(
      guestCache.solvedIds.filter((id) => validPuzzleIdSet.has(id))
    );

    const guestStages: PuzzleStageRecord[] = initialPuzzles.map((puzzle) => ({
      puzzle,
      alreadySolved: solvedSet.has(puzzle.id),
      attemptCount: guestCache.attemptsById[puzzle.id] ?? 0,
      usedHintIndices: guestCache.usedHintsById[puzzle.id] ?? [],
      revealedHints: guestCache.revealedHintsById[puzzle.id] ?? {},
      missingClueIds: puzzle.requiredClueIds.filter(
        (cid) => !discoveredSet.has(cid)
      ),
      missingPrerequisitePuzzleIds: puzzle.prerequisitePuzzleIds.filter(
        (pid) => !solvedSet.has(pid)
      ),
      explanation: solvedSet.has(puzzle.id)
        ? guestCache.explanationsById[puzzle.id]
        : undefined,
    }));

    const previewPuzzlePoints = Object.entries(guestCache.pointsById)
      .filter(([pid]) => solvedSet.has(pid))
      .reduce((sum, [, pts]) => sum + (Number.isFinite(pts) ? pts : 0), 0);
    const cluePoints = localProgress.discoveredClues.length * 25;
    const guestScore = previewPuzzlePoints + cluePoints;
    const firstUnsolvedIdx = guestStages.findIndex((s) => !s.alreadySolved);

    return {
      kind: "ready",
      authenticated: false,
      discoveredClues: localProgress.discoveredClues,
      displayScore: guestScore,
      missionScore: guestScore,
      stages: guestStages,
      activeIndex: firstUnsolvedIdx >= 0 ? firstUnsolvedIdx : 0,
      completionSummary: null,
    };
  }

  const localProgress = getClientInvestigationProgress(missionId, clueLeads);
  if (localProgress.discoveredClueIds.length > 0) {
    await fetch("/api/progress", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        missionId,
        clueIds: localProgress.discoveredClueIds,
      }),
    }).catch(() => {
      // Non-fatal if already synced or temporarily unavailable
    });
  }

  const [progressRes, ...puzzleResponses] = await Promise.all([
    fetch(`/api/progress?missionId=${encodeURIComponent(missionId)}`, {
      method: "GET",
      credentials: "same-origin",
      cache: "no-store",
    }),
    ...initialPuzzles.map((p) =>
      fetch(`/api/puzzles/${p.id}`, {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
      })
    ),
  ]);

  let resolvedClues: DiscoveredClue[] = [];
  let resolvedTotalScore = sessionJson?.data?.user?.totalScore ?? 0;
  let resolvedMissionScore = missionJson.data.score ?? 0;
  let resolvedMissionStatus = missionJson.data.status;
  let resolvedScoreBreakdown: MissionScoreBreakdown | undefined;

  if (progressRes.ok) {
    const progressJson = (await progressRes.json()) as ProgressResponse;
    if (progressJson.data) {
      resolvedTotalScore = progressJson.data.totalScore;
      const mRow = progressJson.data.missions.find(
        (m) => m.missionId === missionId
      );
      if (mRow) {
        resolvedClues = mRow.investigation.discoveredClues;
        resolvedMissionScore = mRow.score;
        resolvedMissionStatus = mRow.status;
        resolvedScoreBreakdown = mRow.scoreBreakdown;
      }
    }
  }

  const nextStages: PuzzleStageRecord[] = [];
  for (let i = 0; i < initialPuzzles.length; i++) {
    const fallbackPuzzle = initialPuzzles[i]!;
    const pRes = puzzleResponses[i];
    if (pRes && pRes.ok) {
      const pJson = (await pRes.json()) as PuzzleStatusApiResponse;
      if (pJson.data) {
        nextStages.push({
          puzzle: pJson.data.puzzle,
          alreadySolved: pJson.data.alreadySolved,
          attemptCount: pJson.data.attemptCount,
          usedHintIndices: pJson.data.usedHintIndices,
          revealedHints: pJson.data.revealedHints ?? {},
          missingClueIds: pJson.data.missingClueIds,
          missingPrerequisitePuzzleIds: pJson.data.missingPrerequisitePuzzleIds,
          explanation: pJson.data.explanation,
        });
        continue;
      }
    }
    const discoveredSet = new Set(resolvedClues.map((c) => c.clueId));
    nextStages.push({
      puzzle: fallbackPuzzle,
      alreadySolved: false,
      attemptCount: 0,
      usedHintIndices: [],
      revealedHints: {},
      missingClueIds: fallbackPuzzle.requiredClueIds.filter(
        (cid) => !discoveredSet.has(cid)
      ),
      missingPrerequisitePuzzleIds: [...fallbackPuzzle.prerequisitePuzzleIds],
    });
  }

  const firstUnsolvedIdx = nextStages.findIndex((s) => !s.alreadySolved);
  let completionSummary: MissionCompletionSummary | null = null;
  if (resolvedMissionStatus === "completed" && firstUnsolvedIdx < 0) {
    const currentIdx = missionSummaries.findIndex((m) => m.id === missionId);
    const nextMission =
      currentIdx >= 0 && currentIdx + 1 < missionSummaries.length
        ? missionSummaries[currentIdx + 1]?.id ?? null
        : null;
    completionSummary = {
      missionId,
      missionTitle,
      totalScore: resolvedTotalScore,
      missionScore: resolvedMissionScore,
      bonusAwarded: 0,
      alreadyCompleted: true,
      unlockedNextMissionId: nextMission,
      puzzlesCompletedCount: nextStages.length,
      totalPuzzlesCount: nextStages.length,
      cluesDiscoveredCount: resolvedClues.length,
      totalCluesCount: clueLeads.length,
      isGuestPreview: false,
      scoreBreakdown: resolvedScoreBreakdown,
      takeaways: nextStages
        .filter((s) => s.explanation)
        .map((s) => ({
          puzzleId: s.puzzle.id,
          title: s.puzzle.title,
          explanation: s.explanation!,
        })),
    };
  }

  return {
    kind: "ready",
    authenticated: true,
    discoveredClues: resolvedClues,
    displayScore: resolvedTotalScore,
    missionScore: resolvedMissionScore,
    stages: nextStages,
    activeIndex: firstUnsolvedIdx >= 0 ? firstUnsolvedIdx : 0,
    completionSummary,
  };
}

export function PuzzleEngine({
  missionId,
  missionTitle,
  missionDescription,
  educationalObjective,
  clueLeads,
  initialPuzzles,
  missionSummaries,
}: PuzzleEngineProps) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [lockedMessage, setLockedMessage] = useState<string | null>(null);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean | null>(null);

  const [stages, setStages] = useState<PuzzleStageRecord[]>(() =>
    buildInitialStages(initialPuzzles)
  );
  const [activeIndex, setActiveIndex] = useState(0);
  const [discoveredClues, setDiscoveredClues] = useState<DiscoveredClue[]>([]);
  const [displayScore, setDisplayScore] = useState(0);
  const [missionScore, setMissionScore] = useState(0);

  const [selectedIdsByPuzzle, setSelectedIdsByPuzzle] = useState<
    Record<string, string[]>
  >({});
  const [pairMapByPuzzle, setPairMapByPuzzle] = useState<
    Record<string, Record<string, string>>
  >({});
  const [submissionByPuzzle, setSubmissionByPuzzle] = useState<
    Record<string, PuzzleSubmissionResult | null>
  >({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [requestingHint, setRequestingHint] = useState(false);
  const [aiHintsByPuzzle, setAiHintsByPuzzle] = useState<
    Record<string, Partial<Record<AiHintLevel, AiHintResponse>>>
  >({});
  const [requestingAiHint, setRequestingAiHint] = useState(false);
  const [aiHintError, setAiHintError] = useState<string | null>(null);
  const [completingMission, setCompletingMission] = useState(false);
  const [activatingGuest, setActivatingGuest] = useState(false);
  const [guestNote, setGuestNote] = useState<string | null>(null);
  const [completionSummary, setCompletionSummary] =
    useState<MissionCompletionSummary | null>(null);

  const [refreshTick, setRefreshTick] = useState(0);

  useEffect(() => {
    let cancelled = false;
    void fetchEngineSnapshot({
      missionId,
      missionTitle,
      clueLeads,
      initialPuzzles,
      missionSummaries,
    })
      .then((snapshot) => {
        if (cancelled) return;
        setIsAuthenticated(snapshot.authenticated);
        if (snapshot.kind === "locked") {
          setLockedMessage(snapshot.lockedMessage);
          setLoading(false);
          return;
        }
        setDiscoveredClues(snapshot.discoveredClues);
        setDisplayScore(snapshot.displayScore);
        setMissionScore(snapshot.missionScore);
        setStages(snapshot.stages);
        setActiveIndex(snapshot.activeIndex);
        if (snapshot.completionSummary) {
          setCompletionSummary(snapshot.completionSummary);
        }
        setLoading(false);
      })
      .catch(() => {
        if (cancelled) return;
        setLoadError(
          "Unable to connect to the puzzle verification service right now. Please try refreshing."
        );
        setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [clueLeads, initialPuzzles, missionId, missionSummaries, missionTitle, refreshTick]);

  const handleRetryLoad = () => {
    setLoading(true);
    setLoadError(null);
    setLockedMessage(null);
    setRefreshTick((n) => n + 1);
  };

  const activeStage = stages[activeIndex] ?? null;
  const activePuzzle = activeStage?.puzzle ?? null;
  const allPuzzlesSolved =
    stages.length > 0 && stages.every((s) => s.alreadySolved);

  const handleToggleOption = (optionId: string) => {
    if (!activePuzzle) return;
    setSubmitError(null);
    setSelectedIdsByPuzzle((prev) => {
      const current = prev[activePuzzle.id] ?? [];
      if (activePuzzle.questionType === "multi_select") {
        const exists = current.includes(optionId);
        return {
          ...prev,
          [activePuzzle.id]: exists
            ? current.filter((id) => id !== optionId)
            : [...current, optionId],
        };
      }
      return { ...prev, [activePuzzle.id]: [optionId] };
    });
  };

  const handleAssignPair = (situationId: string, actionId: string) => {
    if (!activePuzzle) return;
    setSubmitError(null);
    setPairMapByPuzzle((prev) => ({
      ...prev,
      [activePuzzle.id]: {
        ...(prev[activePuzzle.id] ?? {}),
        [situationId]: actionId,
      },
    }));
  };

  const buildAnswerPayload = (): string | string[] | null => {
    if (!activePuzzle) return null;
    if (activePuzzle.questionType === "match_pairs") {
      const pairMap = pairMapByPuzzle[activePuzzle.id] ?? {};
      const situations = activePuzzle.matchItems ?? [];
      const pairs: string[] = [];
      for (const sit of situations) {
        const chosen = pairMap[sit.id];
        if (!chosen) return null;
        pairs.push(`${sit.id}::${chosen}`);
      }
      return pairs;
    }

    const chosenIds = selectedIdsByPuzzle[activePuzzle.id] ?? [];
    if (chosenIds.length === 0) return null;
    return activePuzzle.questionType === "multi_select"
      ? chosenIds
      : chosenIds[0]!;
  };

  const handleRequestHint = async (hintIndex: number) => {
    if (!activePuzzle || !activeStage) return;
    setRequestingHint(true);
    setSubmitError(null);

    try {
      let hintData: PuzzleHintResponse | undefined;

      if (isAuthenticated) {
        const res = await fetch(`/api/puzzles/${activePuzzle.id}/hint`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ hintIndex }),
        });
        const json = (await res.json()) as PuzzleHintApiResponse;
        if (!res.ok || !json.data) {
          setSubmitError(json.error?.message ?? "Unable to reveal hint.");
          return;
        }
        hintData = json.data;
      } else {
        const actionRes = await requestGuestMission01HintAction(
          activePuzzle.id,
          hintIndex
        );
        if (!actionRes.ok || !actionRes.data) {
          setSubmitError(actionRes.error ?? "Unable to reveal hint.");
          return;
        }
        hintData = actionRes.data;
      }

      const resolvedHint = hintData;
      setStages((prev) =>
        prev.map((stage) => {
          if (stage.puzzle.id !== activePuzzle.id) return stage;
          const nextIndices = stage.usedHintIndices.includes(
            resolvedHint.hintIndex
          )
            ? stage.usedHintIndices
            : [...stage.usedHintIndices, resolvedHint.hintIndex].sort(
                (a, b) => a - b
              );
          const nextRevealed = {
            ...stage.revealedHints,
            [resolvedHint.hintIndex]: resolvedHint.hint,
          };
          if (!isAuthenticated && missionId === "mission-01") {
            const cache = readGuestMission01Cache();
            cache.usedHintsById[activePuzzle.id] = nextIndices;
            cache.revealedHintsById[activePuzzle.id] = nextRevealed;
            writeGuestMission01Cache(cache);
          }
          return {
            ...stage,
            usedHintIndices: nextIndices,
            revealedHints: nextRevealed,
          };
        })
      );
    } catch {
      setSubmitError("Failed to request puzzle hint.");
    } finally {
      setRequestingHint(false);
    }
  };

  const handleRequestAiHint = async (hintLevel: AiHintLevel) => {
    if (!activePuzzle || requestingAiHint) return;
    if (aiHintsByPuzzle[activePuzzle.id]?.[hintLevel]) return;

    setRequestingAiHint(true);
    setAiHintError(null);

    try {
      const res = await fetch("/api/ai/hint", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          missionId,
          puzzleId: activePuzzle.id,
          hintLevel,
        }),
      });
      const json = (await res.json()) as {
        data?: AiHintResponse;
        error?: { code: string; message: string };
      };
      if (!res.ok || !json.data) {
        setAiHintError(
          json.error?.message ??
            "AI learning hints are unavailable right now. You can still use predefined hints or EchoSpace clues."
        );
        return;
      }

      const hintPayload = json.data;
      setAiHintsByPuzzle((prev) => ({
        ...prev,
        [activePuzzle.id]: {
          ...(prev[activePuzzle.id] ?? {}),
          [hintPayload.hintLevel]: hintPayload,
        },
      }));
    } catch {
      setAiHintError("Unable to contact AI smart hint service.");
    } finally {
      setRequestingAiHint(false);
    }
  };

  const handleSubmit = async () => {
    if (!activePuzzle || !activeStage) return;
    const answerPayload = buildAnswerPayload();
    if (!answerPayload) {
      setSubmitError(
        activePuzzle.questionType === "match_pairs"
          ? "Assign a protective action to every situation before submitting."
          : "Select an answer option before submitting."
      );
      return;
    }

    setSubmitting(true);
    setSubmitError(null);

    try {
      let resultData: PuzzleSubmissionResult | undefined;

      if (isAuthenticated) {
        const res = await fetch(`/api/puzzles/${activePuzzle.id}/submit`, {
          method: "POST",
          credentials: "same-origin",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ answer: answerPayload }),
        });
        const json = (await res.json()) as PuzzleSubmitApiResponse;
        if (!res.ok || !json.data) {
          setSubmitError(
            json.error?.message ?? "Submission rejected by server."
          );
          return;
        }
        resultData = json.data;
      } else {
        const solvedIds = stages
          .filter((s) => s.alreadySolved)
          .map((s) => s.puzzle.id);
        const actionRes = await validateGuestMission01PuzzleAction({
          puzzleId: activePuzzle.id,
          answer: answerPayload,
          discoveredClueIds: discoveredClues.map((c) => c.clueId),
          solvedPuzzleIds: solvedIds,
          hintsUsedCount: activeStage.usedHintIndices.length,
        });
        if (!actionRes.ok || !actionRes.data) {
          setSubmitError(actionRes.error ?? "Validation failed.");
          return;
        }
        resultData = actionRes.data;
      }

      const verified = resultData;
      setSubmissionByPuzzle((prev) => ({
        ...prev,
        [activePuzzle.id]: verified,
      }));

      if (!isAuthenticated && missionId === "mission-01") {
        const cache = readGuestMission01Cache();
        cache.attemptsById[activePuzzle.id] =
          (cache.attemptsById[activePuzzle.id] ?? 0) + 1;
        if (verified.isCorrect && !cache.solvedIds.includes(activePuzzle.id)) {
          cache.solvedIds.push(activePuzzle.id);
          cache.pointsById[activePuzzle.id] = verified.pointsAwarded;
          if (verified.explanation) {
            cache.explanationsById[activePuzzle.id] = verified.explanation;
          }
        }
        writeGuestMission01Cache(cache);
      }

      if (isAuthenticated) {
        setDisplayScore(verified.totalScore);
      } else if (verified.isCorrect && !verified.alreadySolved) {
        setDisplayScore((prev) => prev + verified.pointsAwarded);
        setMissionScore((prev) => prev + verified.pointsAwarded);
      }

      setStages((prev) => {
        const updated = prev.map((stage) => {
          if (stage.puzzle.id !== activePuzzle.id) return stage;
          return {
            ...stage,
            alreadySolved: stage.alreadySolved || verified.isCorrect,
            attemptCount: verified.attemptCount,
            explanation: verified.explanation ?? stage.explanation,
          };
        });

        const solvedSet = new Set(
          updated.filter((s) => s.alreadySolved).map((s) => s.puzzle.id)
        );
        return updated.map((stage) => ({
          ...stage,
          missingPrerequisitePuzzleIds:
            stage.puzzle.prerequisitePuzzleIds.filter(
              (pid) => !solvedSet.has(pid)
            ),
        }));
      });
    } catch {
      setSubmitError("Network error while validating submission.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleCompleteMission = async () => {
    setCompletingMission(true);
    setSubmitError(null);

    try {
      const takeaways = stages
        .filter((s) => s.explanation)
        .map((s) => ({
          puzzleId: s.puzzle.id,
          title: s.puzzle.title,
          explanation: s.explanation!,
        }));

      if (!isAuthenticated) {
        const cluePoints = discoveredClues.length * 25;
        const puzzlePoints = Math.max(0, missionScore - cluePoints);
        setCompletionSummary({
          missionId,
          missionTitle,
          totalScore: displayScore,
          missionScore,
          bonusAwarded: 0,
          alreadyCompleted: false,
          unlockedNextMissionId: null,
          puzzlesCompletedCount: stages.filter((s) => s.alreadySolved).length,
          totalPuzzlesCount: stages.length,
          cluesDiscoveredCount: discoveredClues.length,
          totalCluesCount: clueLeads.length,
          isGuestPreview: true,
          scoreBreakdown: {
            cluePoints,
            puzzlePoints,
            completionBonus: 0,
            totalMissionScore: missionScore,
          },
          takeaways,
        });
        return;
      }

      const res = await fetch(`/api/missions/${missionId}/complete`, {
        method: "POST",
        credentials: "same-origin",
      });
      const json = (await res.json()) as CompleteMissionApiResponse;
      if (!res.ok || !json.data) {
        setSubmitError(
          json.error?.message ??
            "Mission requirements are not yet fully verified on the server."
        );
        return;
      }

      setDisplayScore(json.data.totalScore);
      setMissionScore(json.data.missionScore);
      setCompletionSummary({
        missionId,
        missionTitle,
        totalScore: json.data.totalScore,
        missionScore: json.data.missionScore,
        bonusAwarded: json.data.bonusAwarded,
        alreadyCompleted: json.data.alreadyCompleted,
        unlockedNextMissionId: json.data.unlockedNextMissionId,
        puzzlesCompletedCount: stages.length,
        totalPuzzlesCount: stages.length,
        cluesDiscoveredCount: discoveredClues.length,
        totalCluesCount: clueLeads.length,
        isGuestPreview: false,
        scoreBreakdown: json.data.scoreBreakdown,
        newlyUnlockedAchievements: json.data.newlyUnlockedAchievements,
        takeaways,
      });
    } catch {
      setSubmitError("Unable to finalize mission completion.");
    } finally {
      setCompletingMission(false);
    }
  };

  const handleActivateGuestSession = async () => {
    setActivatingGuest(true);
    setGuestNote(null);
    try {
      const res = await fetch("/api/auth/guest", {
        method: "POST",
        credentials: "same-origin",
      });
      if (res.ok) {
        handleRetryLoad();
      } else {
        setGuestNote(
          "Server anonymous guest login is disabled on this project. Mission 01 server validation continues locally in Guest Mode."
        );
      }
    } catch {
      setGuestNote(
        "Unable to reach guest session endpoint; continuing Mission 01 locally."
      );
    } finally {
      setActivatingGuest(false);
    }
  };

  const nextMissionTitle = completionSummary?.unlockedNextMissionId
    ? missionSummaries.find(
        (m) => m.id === completionSummary.unlockedNextMissionId
      )?.title ?? null
    : null;

  return (
    <div className="relative min-h-screen bg-[#160F1D] text-[#FBF7FA]">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-20"
        style={{
          backgroundImage:
            "linear-gradient(to right, rgba(91,55,101,0.34) 1px, transparent 1px), linear-gradient(to bottom, rgba(91,55,101,0.34) 1px, transparent 1px)",
          backgroundSize: "48px 48px",
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[320px]"
        style={{
          background:
            "radial-gradient(ellipse at 50% 0%, rgba(158,104,153,0.16), transparent 65%)",
        }}
      />

      <div className="relative">
        <PuzzleHeader
          missionId={missionId}
          missionTitle={missionTitle}
          missionDescription={missionDescription}
          activePuzzle={completionSummary ? null : activePuzzle}
          activeIndex={activeIndex}
          totalPuzzles={stages.length}
          displayScore={displayScore}
          isAuthenticated={isAuthenticated}
        />

        <main className="mx-auto w-full max-w-6xl space-y-6 px-4 py-6 sm:px-6">
          {loading ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-12 text-center">
              <div className="h-9 w-9 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
              <p className="mt-4 font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
                Initializing verification console...
              </p>
            </div>
          ) : lockedMessage ? (
            <section
              aria-labelledby="locked-mission-heading"
              className="mx-auto max-w-xl rounded-2xl border border-[#BA88AE]/55 bg-[#211629]/95 p-6 text-center shadow-[0_0_40px_rgba(91,55,101,0.2)] sm:p-8"
            >
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE]">
                <Lock className="h-6 w-6" />
              </div>
              <h2
                id="locked-mission-heading"
                className="mt-4 text-lg font-bold text-[#FBF7FA]"
              >
                Access Restricted
              </h2>
              <p className="mt-2 text-sm leading-relaxed text-[#B7A6B8]">
                {lockedMessage}
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Link
                  href="/play/mission-01/simulation"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500"
                >
                  <Radar className="h-4 w-4" />
                  <span>Go to Mission 01</span>
                </Link>
                <Link
                  href={`/play/${missionId}/simulation`}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back to Simulation</span>
                </Link>
              </div>
            </section>
          ) : loadError ? (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-center"
            >
              <ShieldAlert className="mx-auto h-8 w-8 text-rose-300" />
              <p className="mt-3 text-sm font-medium text-rose-100">
                {loadError}
              </p>
              <button
                type="button"
                onClick={handleRetryLoad}
                className="mt-4 rounded-xl bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30"
              >
                Retry Connection
              </button>
            </div>
          ) : completionSummary ? (
            <MissionCompleteScreen
              summary={completionSummary}
              educationalObjective={educationalObjective}
              nextMissionTitle={nextMissionTitle}
              onReviewPuzzles={() => setCompletionSummary(null)}
            />
          ) : activePuzzle && activeStage ? (
            <>
              {isAuthenticated === false && (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-500/30 bg-sky-500/10 px-4 py-3 text-xs text-sky-100">
                  <div>
                    <strong className="text-white">
                      Guest Explorer (Mission 01):
                    </strong>{" "}
                    Server-side validation is active, while progress stays local
                    to this browser unless signed in.
                    {guestNote && (
                      <p className="mt-1 text-amber-200">{guestNote}</p>
                    )}
                  </div>
                  <button
                    type="button"
                    disabled={activatingGuest}
                    onClick={() => void handleActivateGuestSession()}
                    className="shrink-0 rounded-xl border border-sky-400/40 bg-sky-500/20 px-3 py-1.5 font-semibold text-white hover:bg-sky-500/30 disabled:opacity-60"
                  >
                    {activatingGuest
                      ? "Connecting..."
                      : "Enable Persistent Guest Session"}
                  </button>
                </div>
              )}

              <PuzzleProgress
                stages={stages}
                activeIndex={activeIndex}
                discoveredCluesCount={discoveredClues.length}
                totalCluesCount={clueLeads.length}
                onSelectStage={(idx) => {
                  setSubmitError(null);
                  setActiveIndex(idx);
                }}
              />

              <section
                aria-labelledby="active-puzzle-title"
                className="rounded-2xl border border-slate-800/90 bg-slate-900/85 p-5 shadow-xl sm:p-7"
              >
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${PUZZLE_KIND_LABELS[activePuzzle.puzzleKind].accentClass}`}
                      >
                        {PUZZLE_KIND_LABELS[activePuzzle.puzzleKind].badge}
                      </span>
                      <span className="text-xs text-slate-400">
                        Max Reward: +{activePuzzle.maxPoints} pts
                      </span>
                      {activeStage.attemptCount > 0 && (
                        <span className="text-xs text-slate-500">
                          · Attempts: {activeStage.attemptCount}
                        </span>
                      )}
                    </div>
                    <h2
                      id="active-puzzle-title"
                      className="mt-2 text-lg font-bold text-white sm:text-xl"
                    >
                      {activePuzzle.title}
                    </h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-slate-200">
                      {activePuzzle.prompt}
                    </p>
                  </div>

                  {activeStage.alreadySolved && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-200">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Solved
                    </span>
                  )}
                </div>

                <div className="mt-5">
                  {activePuzzle.puzzleKind === "find_the_clue" && (
                    <FindTheCluePuzzle
                      missionId={missionId}
                      puzzle={activePuzzle}
                      clueLeads={clueLeads}
                      discoveredClues={discoveredClues}
                      selectedIds={selectedIdsByPuzzle[activePuzzle.id] ?? []}
                      disabled={activeStage.alreadySolved || submitting}
                      onToggleOption={handleToggleOption}
                    />
                  )}

                  {activePuzzle.puzzleKind === "multiple_choice" && (
                    <MultipleChoicePuzzle
                      puzzle={activePuzzle}
                      selectedIds={selectedIdsByPuzzle[activePuzzle.id] ?? []}
                      disabled={activeStage.alreadySolved || submitting}
                      onToggleOption={handleToggleOption}
                    />
                  )}

                  {activePuzzle.puzzleKind === "match_the_action" && (
                    <MatchTheActionPuzzle
                      puzzle={activePuzzle}
                      pairMap={pairMapByPuzzle[activePuzzle.id] ?? {}}
                      disabled={activeStage.alreadySolved || submitting}
                      onAssignPair={handleAssignPair}
                    />
                  )}

                  {activePuzzle.puzzleKind === "unlock_room" && (
                    <UnlockRoomPuzzle
                      missionId={missionId}
                      puzzle={activePuzzle}
                      stages={stages}
                      discoveredClues={discoveredClues}
                      selectedIds={selectedIdsByPuzzle[activePuzzle.id] ?? []}
                      disabled={activeStage.alreadySolved || submitting}
                      onToggleOption={handleToggleOption}
                    />
                  )}
                </div>

                {!activeStage.alreadySolved && (
                  <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-5">
                    <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400">
                      {activeStage.missingClueIds.length > 0 && (
                        <span className="inline-flex items-center gap-1 text-amber-300">
                          <AlertTriangle className="h-3.5 w-3.5" />
                          Requires {activeStage.missingClueIds.length} more
                          EchoSpace clue
                          {activeStage.missingClueIds.length === 1 ? "" : "s"}.
                        </span>
                      )}
                      {activeStage.missingPrerequisitePuzzleIds.length > 0 && (
                        <span className="inline-flex items-center gap-1.5 text-amber-300">
                          <Lock className="h-3.5 w-3.5" />
                          Complete earlier stage(s) first.
                          <button
                            type="button"
                            onClick={() => {
                              const firstTodo = stages.findIndex(
                                (s) => !s.alreadySolved
                              );
                              if (firstTodo >= 0) setActiveIndex(firstTodo);
                            }}
                            className="underline hover:text-amber-100"
                          >
                            Jump to next unsolved stage
                          </button>
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      disabled={submitting}
                      onClick={() => void handleSubmit()}
                      className="inline-flex items-center gap-2 rounded-xl bg-violet-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-violet-500 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-violet-400"
                    >
                      <span>
                        {submitting
                          ? "Validating..."
                          : activePuzzle.puzzleKind === "unlock_room"
                            ? "Verify & Unlock Room"
                            : "Submit Answer"}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                )}

                <div className="mt-5">
                  <PuzzleFeedback
                    hintCount={activePuzzle.hintCount}
                    usedHintIndices={activeStage.usedHintIndices}
                    revealedHints={activeStage.revealedHints}
                    requestingHint={requestingHint}
                    aiHints={aiHintsByPuzzle[activePuzzle.id] ?? {}}
                    requestingAiHint={requestingAiHint}
                    aiHintError={aiHintError}
                    submissionResult={
                      submissionByPuzzle[activePuzzle.id] ?? null
                    }
                    submitError={submitError}
                    alreadySolved={activeStage.alreadySolved}
                    savedExplanation={activeStage.explanation}
                    hasNextStage={activeIndex + 1 < stages.length}
                    allPuzzlesSolved={allPuzzlesSolved}
                    completingMission={completingMission}
                    onRequestHint={(idx) => void handleRequestHint(idx)}
                    onRequestAiHint={(level) => void handleRequestAiHint(level)}
                    onContinueNext={() => {
                      setSubmitError(null);
                      setAiHintError(null);
                      setActiveIndex((i) => Math.min(stages.length - 1, i + 1));
                    }}
                    onCompleteMission={() => void handleCompleteMission()}
                  />
                </div>
              </section>
            </>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-slate-900/75 p-8 text-center text-sm text-slate-300">
              No puzzles configured for this mission.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
