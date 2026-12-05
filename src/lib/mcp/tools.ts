import { z } from "zod";
import { getMissionById } from "../../features/echo/services/scenario.service";
import {
  getServerPuzzleDefinition,
  toPublicPuzzle,
} from "../scoring/puzzle-registry";

export type SafetyGuidanceTopic =
  | "impersonation"
  | "privacy"
  | "harassment"
  | "account_protection"
  | "evidence_preservation";

const SAFETY_GUIDANCE_CATALOG: Record<
  SafetyGuidanceTopic,
  {
    topic: SafetyGuidanceTopic;
    title: string;
    summary: string;
    recommendedActions: string[];
    cautions: string[];
  }
> = {
  impersonation: {
    topic: "impersonation",
    title: "Recognizing Online Impersonation",
    summary:
      "Impersonation accounts copy profile photos, display names, or bios while introducing subtle differences in handles, join dates, or urgent off-platform requests.",
    recommendedActions: [
      "Inspect exact handle spelling character-by-character (for example digit substitutions).",
      "Compare account creation dates, follower-to-following ratios, and official bio links.",
      "Confirm unexpected giveaways or payment/email requests directly via the verified channel.",
      "Report lookalike accounts through the platform's safety tools.",
    ],
    cautions: [
      "Do not click unfamiliar external claim links or share personal contact details under countdown pressure.",
      "Avoid escalating with or publicly debating suspected scammers in comments.",
    ],
  },
  privacy: {
    topic: "privacy",
    title: "Digital Privacy & Location Protection",
    summary:
      "Even harmless individual posts can combine to reveal daily routines, dorm/building entry gates, personal identifiers, or empty-residence timing.",
    recommendedActions: [
      "Disable default precise location geo-tagging on posts.",
      "Review profile visibility, tagging permissions, and public email/contact display.",
      "Blur or crop student IDs, barcodes, tickets, and building signage before posting.",
      "Share travel updates after returning rather than broadcasting real-time absences.",
    ],
    cautions: [
      "Never assume public social posts are only visible to friends.",
    ],
  },
  harassment: {
    topic: "harassment",
    title: "Digital Boundaries & Online Harassment",
    summary:
      "Healthy digital communication respects a clear refusal. Repeated unwanted messages, coercion, intimidation, or using backup handles to bypass mutes are boundary violations—not the target's fault.",
    recommendedActions: [
      "State boundaries clearly once if safe, without feeling obligated to keep debating.",
      "Mute or block both primary and secondary bypass accounts.",
      "Report coercive or abusive behavior using platform and institutional reporting options.",
      "Reach out to a trusted mentor, friend, or safety advisor for solidarity and support.",
    ],
    cautions: [
      "Do not blame yourself for setting a boundary or activating privacy/block controls.",
      "Avoid meeting harassers alone or engaging in retaliatory exchanges.",
    ],
  },
  account_protection: {
    topic: "account_protection",
    title: "Core Account Protection Practices",
    summary:
      "Strong default privacy, multi-factor authentication, and mindful link hygiene reduce impersonation and unauthorized access risks.",
    recommendedActions: [
      "Use unique passphrases and enable multi-factor authentication where supported.",
      "Audit connected apps, follower requests, and default post audience periodically.",
      "Keep sensitive contact details out of public profile bios.",
    ],
    cautions: [
      "Never reuse passwords across platforms or submit credentials through unsolicited DMs.",
    ],
  },
  evidence_preservation: {
    topic: "evidence_preservation",
    title: "Preserving Evidence Safely",
    summary:
      "Messages, bios, and threatening posts can be deleted or edited quickly. Saving clean records before blocking protects your options if you choose to report.",
    recommendedActions: [
      "Take uncropped screenshots showing full usernames, handles, timestamps, and context.",
      "Copy profile URLs or handle spellings accurately into a safe personal folder.",
      "Save evidence before blocking or reporting so platform moderators can verify the pattern.",
    ],
    cautions: [
      "Store screenshots privately rather than resharing abusive content publicly.",
    ],
  },
};

export interface McpToolDefinition<TInput = unknown> {
  name: string;
  description: string;
  inputSchema: {
    type: "object";
    properties: Record<string, unknown>;
    required: string[];
    additionalProperties: false;
  };
  zodSchema: z.ZodType<TInput>;
  readOnly: true;
  execute: (input: TInput) => unknown;
}

const getMissionObjectivesSchema = z
  .object({
    missionId: z.string().trim().min(1).max(80),
  })
  .strict();

const getSafetyGuidanceSchema = z
  .object({
    topic: z.enum([
      "impersonation",
      "privacy",
      "harassment",
      "account_protection",
      "evidence_preservation",
    ]),
  })
  .strict();

const getPuzzleContextSchema = z
  .object({
    puzzleId: z.string().trim().min(1).max(80),
  })
  .strict();

export const MCP_TOOLS: McpToolDefinition[] = [
  {
    name: "get_mission_learning_objectives",
    description:
      "Read-only tool returning public educational objectives and high-level scenario context for an ECHO mission. Excludes hidden clues, answer keys, and private player data.",
    inputSchema: {
      type: "object",
      properties: {
        missionId: {
          type: "string",
          description: "Mission identifier (e.g., mission-01, mission-02, mission-03).",
        },
      },
      required: ["missionId"],
      additionalProperties: false,
    },
    zodSchema: getMissionObjectivesSchema,
    readOnly: true,
    execute: (rawInput) => {
      const { missionId } = rawInput as z.infer<typeof getMissionObjectivesSchema>;
      const mission = getMissionById(missionId);
      if (!mission) {
        return {
          found: false,
          error: `Mission "${missionId}" not found.`,
        };
      }
      return {
        found: true,
        missionId: mission.id,
        title: mission.title,
        difficulty: mission.difficulty,
        description: mission.description,
        educationalObjective: mission.educationalObjective,
        investigationObjectives: mission.investigationObjectives,
      };
    },
  },
  {
    name: "get_digital_safety_guidance",
    description:
      "Read-only tool retrieving survivor-centered educational guidance on impersonation, privacy, harassment, account protection, and evidence preservation.",
    inputSchema: {
      type: "object",
      properties: {
        topic: {
          type: "string",
          enum: [
            "impersonation",
            "privacy",
            "harassment",
            "account_protection",
            "evidence_preservation",
          ],
          description: "Approved educational safety topic.",
        },
      },
      required: ["topic"],
      additionalProperties: false,
    },
    zodSchema: getSafetyGuidanceSchema,
    readOnly: true,
    execute: (rawInput) => {
      const { topic } = rawInput as z.infer<typeof getSafetyGuidanceSchema>;
      return SAFETY_GUIDANCE_CATALOG[topic];
    },
  },
  {
    name: "get_puzzle_learning_context",
    description:
      "Read-only tool returning public learning metadata for a CTRL+HER puzzle without exposing answer keys, validation rules, predefined hints, or explanations.",
    inputSchema: {
      type: "object",
      properties: {
        puzzleId: {
          type: "string",
          description: "Puzzle identifier (e.g., mission-01-puzzle-01).",
        },
      },
      required: ["puzzleId"],
      additionalProperties: false,
    },
    zodSchema: getPuzzleContextSchema,
    readOnly: true,
    execute: (rawInput) => {
      const { puzzleId } = rawInput as z.infer<typeof getPuzzleContextSchema>;
      const def = getServerPuzzleDefinition(puzzleId);
      if (!def) {
        return {
          found: false,
          error: `Puzzle "${puzzleId}" not found.`,
        };
      }
      const pub = toPublicPuzzle(def);
      const mission = getMissionById(pub.missionId);
      return {
        found: true,
        puzzleId: pub.id,
        missionId: pub.missionId,
        missionTitle: mission?.title ?? pub.missionId,
        educationalObjective: mission?.educationalObjective ?? "",
        stageNumber: pub.stageNumber,
        puzzleKind: pub.puzzleKind,
        title: pub.title,
        prompt: pub.prompt,
        requiredClueCount: pub.requiredClueIds.length,
        prerequisitePuzzleCount: pub.prerequisitePuzzleIds.length,
      };
    },
  },
];

export function listMcpTools() {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
    },
  }));
}

export function executeMcpTool(
  name: string,
  args: unknown
): { ok: true; data: unknown } | { ok: false; code: string; message: string } {
  const tool = MCP_TOOLS.find((t) => t.name === name);
  if (!tool) {
    return {
      ok: false,
      code: "TOOL_NOT_FOUND",
      message: `MCP tool "${name}" is not registered.`,
    };
  }

  const parsed = tool.zodSchema.safeParse(args ?? {});
  if (!parsed.success) {
    return {
      ok: false,
      code: "INVALID_PARAMS",
      message: parsed.error.issues.map((i) => i.message).join("; "),
    };
  }

  return {
    ok: true,
    data: tool.execute(parsed.data),
  };
}

export function inferSafetyTopicForText(text: string): SafetyGuidanceTopic {
  const lower = text.toLowerCase();
  if (
    lower.includes("impersonat") ||
    lower.includes("fake account") ||
    lower.includes("lookalike") ||
    lower.includes("scam") ||
    lower.includes("verify")
  ) {
    return "impersonation";
  }
  if (
    lower.includes("evidence") ||
    lower.includes("screenshot") ||
    lower.includes("document")
  ) {
    return "evidence_preservation";
  }
  if (
    lower.includes("harass") ||
    lower.includes("boundary") ||
    lower.includes("stalk") ||
    lower.includes("threat") ||
    lower.includes("block") ||
    lower.includes("report") ||
    lower.includes("coerc")
  ) {
    return "harassment";
  }
  if (
    lower.includes("privacy") ||
    lower.includes("location") ||
    lower.includes("geo") ||
    lower.includes("dorm") ||
    lower.includes("visibility")
  ) {
    return "privacy";
  }
  return "account_protection";
}
