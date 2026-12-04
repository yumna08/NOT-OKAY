import type { PublicPuzzle, PuzzleAnswerOption } from "../../types/puzzle";

/**
 * Server-only puzzle definition contract for Developer 3 integration.
 * Answer keys and hints live strictly on the server and are never exposed in PublicPuzzle.
 */
export interface ServerPuzzleDefinition {
  id: string;
  missionId: string;
  title: string;
  prompt: string;
  questionType: "single_choice" | "multi_select" | "text_match";
  options: PuzzleAnswerOption[];
  requiredClueIds: string[];
  maxPoints: number;
  hints: string[];
  /**
   * Server-only answer evaluator (Developer 3 plugs final puzzle rules here).
   */
  validateAnswer: (submitted: string | string[]) => {
    isCorrect: boolean;
    feedback: string;
  };
}

function normalizeMultiSelect(value: string | string[]): string[] {
  const arr = Array.isArray(value) ? value : [value];
  return [...new Set(arr.map((v) => v.trim().toLowerCase()))].sort();
}

function sameAnswerSet(actual: string[], expected: readonly string[]): boolean {
  const sortedExpected = [...expected].map((e) => e.toLowerCase()).sort();
  return (
    actual.length === sortedExpected.length &&
    actual.every((val, idx) => val === sortedExpected[idx])
  );
}

/**
 * Developer 3 Integration Stubs:
 * Minimal server-side puzzle definitions aligned to Missions 01-03 so backend
 * endpoints and scoring can be verified before Developer 3 merges full puzzles.
 */
const DEFAULT_PUZZLE_DEFINITIONS: ServerPuzzleDefinition[] = [
  {
    id: "mission-01-puzzle-01",
    missionId: "mission-01",
    title: "Verify the Impersonation Signals",
    prompt:
      "Select the primary combination of verified signals from EchoSpace that indicates @lina.hartwe1l is impersonating @lina.hartwell.",
    questionType: "multi_select",
    options: [
      { id: "opt-homoglyph", label: "Lookalike handle (@lina.hartwe1l vs @lina.hartwell)" },
      { id: "opt-age-link", label: "Recent account creation + unrecognized external claim link" },
      { id: "opt-follower-only", label: "Having fewer than 500 followers alone" },
      { id: "opt-urgent-dm", label: "Urgent off-platform DM giveaway solicitation" },
    ],
    requiredClueIds: ["mission-01-clue-002", "mission-01-clue-003"],
    maxPoints: 100,
    hints: [
      "Compare the exact characters in both usernames and check when each account joined.",
      "Review how @lina.hartwe1l asks followers to respond compared to Lina's stated commission policy.",
    ],
    validateAnswer: (submitted) => {
      const selected = normalizeMultiSelect(submitted);
      const isCorrect = sameAnswerSet(selected, [
        "opt-homoglyph",
        "opt-age-link",
        "opt-urgent-dm",
      ]);
      return {
        isCorrect,
        feedback: isCorrect
          ? "Correct! Corroborating handle spoofing, conflicting account history, and urgent off-platform solicitation confirms impersonation safely."
          : "Not quite—one signal like low follower count is not enough on its own. Look for the multiple corroborating inconsistencies in your collected clues.",
      };
    },
  },
  {
    id: "mission-02-puzzle-01",
    missionId: "mission-02",
    title: "Close the Privacy Exposure Gaps",
    prompt:
      "Which protective changes address the highest-risk exposures uncovered on @nora.kline?",
    questionType: "multi_select",
    options: [
      { id: "opt-disable-gps", label: "Disable default precise location tagging and delayed trip posting" },
      { id: "opt-redact-id", label: "Remove photos exposing student ID numbers and dorm entry gates" },
      { id: "opt-private-contact", label: "Restrict profile visibility and hide public contact email" },
      { id: "opt-delete-hobby", label: "Stop posting about coffee altogether" },
    ],
    requiredClueIds: ["mission-02-clue-001", "mission-02-clue-003"],
    maxPoints: 100,
    hints: [
      "Check Nora's Account Privacy Snapshot for location and contact defaults.",
      "Review the campus pass photo and away-for-weekend post.",
    ],
    validateAnswer: (submitted) => {
      const selected = normalizeMultiSelect(submitted);
      const isCorrect = sameAnswerSet(selected, [
        "opt-disable-gps",
        "opt-redact-id",
        "opt-private-contact",
      ]);
      return {
        isCorrect,
        feedback: isCorrect
          ? "Correct! Tightening visibility/location defaults and avoiding unredacted credentials or real-time absence posts mitigates these privacy risks."
          : "Review the privacy snapshot and post clues again—focus on settings and details that reveal routine, location, or IDs.",
      };
    },
  },
  {
    id: "mission-03-puzzle-01",
    missionId: "mission-03",
    title: "Select the Safe Boundary Response",
    prompt:
      "What sequence of protective steps best supports Maya after identifying repeated unwanted contact and coercion?",
    questionType: "single_choice",
    options: [
      {
        id: "opt-doc-block-report",
        label: "Preserve timestamped screenshots, block both accounts, report harassment, and seek trusted support",
      },
      {
        id: "opt-debate",
        label: "Keep replying to negotiate so the sender won't feel ignored",
      },
      {
        id: "opt-delete-all",
        label: "Delete the message thread immediately without saving evidence",
      },
    ],
    requiredClueIds: ["mission-03-clue-001", "mission-03-clue-004"],
    maxPoints: 100,
    hints: [
      "Re-read Samira Khalid's support message in Mission 03.",
      "Effective digital safety preserves evidence before blocking and reporting.",
    ],
    validateAnswer: (submitted) => {
      const selected = Array.isArray(submitted)
        ? submitted[0]?.trim().toLowerCase()
        : submitted.trim().toLowerCase();
      const isCorrect = selected === "opt-doc-block-report";
      return {
        isCorrect,
        feedback: isCorrect
          ? "Correct! Documenting evidence with timestamps, blocking, reporting, and contacting trusted support protects safety without self-blame."
          : "Not quite—engaging further or deleting evidence prematurely can make protection and reporting harder.",
      };
    },
  },
];

const puzzleRegistry = new Map<string, ServerPuzzleDefinition>(
  DEFAULT_PUZZLE_DEFINITIONS.map((p) => [p.id, p])
);

export function registerPuzzleDefinition(def: ServerPuzzleDefinition): void {
  puzzleRegistry.set(def.id, def);
}

export function getServerPuzzleDefinition(
  puzzleId: string
): ServerPuzzleDefinition | null {
  if (!puzzleId) return null;
  return puzzleRegistry.get(puzzleId) ?? null;
}

export function getServerPuzzlesByMission(
  missionId: string
): ServerPuzzleDefinition[] {
  return [...puzzleRegistry.values()].filter((p) => p.missionId === missionId);
}

export function toPublicPuzzle(def: ServerPuzzleDefinition): PublicPuzzle {
  return {
    id: def.id,
    missionId: def.missionId,
    title: def.title,
    prompt: def.prompt,
    questionType: def.questionType,
    options: def.options,
    requiredClueIds: def.requiredClueIds,
    maxPoints: def.maxPoints,
    hintCount: def.hints.length,
  };
}
