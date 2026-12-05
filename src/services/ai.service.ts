import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type AppDatabase } from "../lib/db";
import { discoveredClues, puzzleCompletions } from "../lib/db/schema";
import { getAiRuntimeConfig } from "../lib/ai/config";
import {
  buildAssistantPrompts,
  buildReflectionPrompts,
  buildSmartHintPrompts,
  HINT_LEVEL_META,
} from "../lib/ai/prompts";
import { createAiProvider, type AiProviderClient } from "../lib/ai/provider";
import {
  detectPromptInjectionAttempt,
  detectUrgentSafetyDistress,
  PROMPT_INJECTION_REFUSAL_RESPONSE,
  sanitizeAiOutput,
  sanitizeConversationHistory,
  URGENT_SAFETY_SUPPORT_RESPONSE,
} from "../lib/ai/safety";
import { executeMcpTool, inferSafetyTopicForText } from "../lib/mcp/tools";
import {
  getServerPuzzleDefinition,
  getServerPuzzlesByMission,
} from "../lib/scoring/puzzle-registry";
import type {
  AiAssistantRequest,
  AiAssistantResponse,
  AiHintRequest,
  AiHintResponse,
  AiReflectionResponse,
  AiStatusPayload,
} from "../types/ai";
import {
  getMissionAccessMap,
  isMissionAccessibleForPlayer,
  resolveMission,
  type MissionAccessOptions,
  type MissionServiceResult,
} from "./mission.service";

const reflectionPayloadSchema = z.object({
  reflection: z.string().trim().min(15).max(1600),
  keyTakeaways: z.array(z.string().trim().min(5).max(350)).min(1).max(5),
});

function topicForMissionId(missionId: string) {
  if (missionId === "mission-01") return "impersonation" as const;
  if (missionId === "mission-02") return "privacy" as const;
  if (missionId === "mission-03") return "harassment" as const;
  return "account_protection" as const;
}

function stripJsonCodeFences(raw: string): string {
  const trimmed = raw.trim();
  const fenceMatch = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return fenceMatch?.[1]?.trim() ?? trimmed;
}

export function getAiStatus(): AiStatusPayload {
  const cfg = getAiRuntimeConfig();
  return {
    configured: cfg.isConfigured,
    provider: cfg.provider,
    model: cfg.model,
  };
}

export async function generateSmartLearningHint(params: {
  userId: string | null;
  input: AiHintRequest;
  options?: MissionAccessOptions;
  db?: AppDatabase;
  providerOverride?: AiProviderClient;
}): Promise<MissionServiceResult<AiHintResponse>> {
  const mission = resolveMission(params.input.missionId);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${params.input.missionId}" was not found.`,
      status: 404,
    };
  }

  const db = params.db ?? getDb();
  const progressMap = await getMissionAccessMap(params.userId, db);
  const access = isMissionAccessibleForPlayer(
    mission.id,
    params.userId,
    progressMap,
    params.options
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "This mission is currently locked.",
      status: 403,
    };
  }

  const def = getServerPuzzleDefinition(params.input.puzzleId);
  if (!def || def.missionId !== mission.id) {
    return {
      ok: false,
      code: "PUZZLE_NOT_FOUND",
      message: `Puzzle "${params.input.puzzleId}" was not found for ${mission.id}.`,
      status: 404,
    };
  }

  // Strictly gather read-only public educational context via MCP tools
  const puzzleCtxRes = executeMcpTool("get_puzzle_learning_context", {
    puzzleId: def.id,
  });
  const guidanceRes = executeMcpTool("get_digital_safety_guidance", {
    topic: topicForMissionId(mission.id),
  });

  if (!puzzleCtxRes.ok || !guidanceRes.ok) {
    return {
      ok: false,
      code: "MCP_CONTEXT_UNAVAILABLE",
      message: "Unable to load puzzle educational context.",
      status: 500,
    };
  }

  const prompts = buildSmartHintPrompts({
    hintLevel: params.input.hintLevel,
    puzzleContext: puzzleCtxRes.data as Record<string, unknown>,
    safetyGuidance: guidanceRes.data as Record<string, unknown>,
  });

  const provider = params.providerOverride ?? createAiProvider();
  const generated = await provider.generateText({
    systemPrompt: prompts.systemPrompt,
    userPrompt: prompts.userPrompt,
    maxTokens: 320,
    temperature: 0.35,
  });

  if (!generated.ok) {
    return {
      ok: false,
      code: generated.code,
      message: generated.message,
      status: generated.status,
    };
  }

  const sanitized = sanitizeAiOutput(generated.text);
  if (!sanitized.ok) {
    return {
      ok: false,
      code: "AI_SAFETY_FILTERED",
      message:
        "AI response was filtered to protect challenge integrity. Please try another hint level or review EchoSpace clues.",
      status: 502,
    };
  }

  return {
    ok: true,
    data: {
      missionId: mission.id,
      puzzleId: def.id,
      hintLevel: params.input.hintLevel,
      levelLabel: HINT_LEVEL_META[params.input.hintLevel].label,
      hint: sanitized.text,
      provider: generated.provider,
      model: generated.model,
    },
  };
}

export async function askEchoLearningAssistant(params: {
  userId: string | null;
  input: AiAssistantRequest;
  options?: MissionAccessOptions;
  db?: AppDatabase;
  providerOverride?: AiProviderClient;
}): Promise<MissionServiceResult<AiAssistantResponse>> {
  let authorizedMissionId: string | null = null;
  let missionContext: Record<string, unknown> | null = null;

  if (params.input.missionId) {
    const mission = resolveMission(params.input.missionId);
    if (!mission) {
      return {
        ok: false,
        code: "MISSION_NOT_FOUND",
        message: `Mission "${params.input.missionId}" was not found.`,
        status: 404,
      };
    }

    const db = params.db ?? getDb();
    const progressMap = await getMissionAccessMap(params.userId, db);
    const access = isMissionAccessibleForPlayer(
      mission.id,
      params.userId,
      progressMap,
      params.options
    );
    if (!access.accessible) {
      return {
        ok: false,
        code: "MISSION_LOCKED",
        message: access.unlockRequirement ?? "This mission is currently locked.",
        status: 403,
      };
    }

    authorizedMissionId = mission.id;
    const mcpMission = executeMcpTool("get_mission_learning_objectives", {
      missionId: mission.id,
    });
    if (mcpMission.ok) {
      missionContext = mcpMission.data as Record<string, unknown>;
    }
  }

  const question = params.input.question.trim();
  const safeHistory = sanitizeConversationHistory(params.input.history);

  if (detectUrgentSafetyDistress(question)) {
    return {
      ok: true,
      data: {
        reply: URGENT_SAFETY_SUPPORT_RESPONSE,
        missionId: authorizedMissionId,
        safetyNotice: true,
        redirected: false,
        provider: "guardrail",
        model: "safety-guardrail-v1",
      },
    };
  }

  const hasInjectionInHistory = safeHistory.some((t) =>
    detectPromptInjectionAttempt(t.content)
  );
  if (detectPromptInjectionAttempt(question) || hasInjectionInHistory) {
    return {
      ok: true,
      data: {
        reply: PROMPT_INJECTION_REFUSAL_RESPONSE,
        missionId: authorizedMissionId,
        safetyNotice: false,
        redirected: true,
        provider: "guardrail",
        model: "safety-guardrail-v1",
      },
    };
  }

  const inferredTopic = authorizedMissionId
    ? topicForMissionId(authorizedMissionId)
    : inferSafetyTopicForText(question);
  const guidanceTopic =
    question.toLowerCase().includes("evidence") ||
    question.toLowerCase().includes("screenshot")
      ? "evidence_preservation"
      : inferSafetyTopicForText(question) !== "account_protection"
        ? inferSafetyTopicForText(question)
        : inferredTopic;

  const guidanceRes = executeMcpTool("get_digital_safety_guidance", {
    topic: guidanceTopic,
  });

  const prompts = buildAssistantPrompts({
    question,
    history: safeHistory,
    missionContext,
    safetyGuidance: (guidanceRes.ok ? guidanceRes.data : {}) as Record<
      string,
      unknown
    >,
  });

  const provider = params.providerOverride ?? createAiProvider();
  const generated = await provider.generateText({
    systemPrompt: prompts.systemPrompt,
    userPrompt: prompts.userPrompt,
    maxTokens: 420,
    temperature: 0.4,
  });

  if (!generated.ok) {
    return {
      ok: false,
      code: generated.code,
      message: generated.message,
      status: generated.status,
    };
  }

  const sanitized = sanitizeAiOutput(generated.text);
  if (!sanitized.ok) {
    return {
      ok: true,
      data: {
        reply: PROMPT_INJECTION_REFUSAL_RESPONSE,
        missionId: authorizedMissionId,
        safetyNotice: false,
        redirected: true,
        provider: "guardrail",
        model: "safety-guardrail-v1",
      },
    };
  }

  return {
    ok: true,
    data: {
      reply: sanitized.text,
      missionId: authorizedMissionId,
      safetyNotice: false,
      redirected: false,
      provider: generated.provider,
      model: generated.model,
    },
  };
}

export async function generateMissionLearningReflection(params: {
  userId: string | null;
  missionId: string;
  options?: MissionAccessOptions;
  db?: AppDatabase;
  providerOverride?: AiProviderClient;
}): Promise<MissionServiceResult<AiReflectionResponse>> {
  const mission = resolveMission(params.missionId);
  if (!mission) {
    return {
      ok: false,
      code: "MISSION_NOT_FOUND",
      message: `Mission "${params.missionId}" was not found.`,
      status: 404,
    };
  }

  const db = params.db ?? getDb();
  const progressMap = await getMissionAccessMap(params.userId, db);
  const access = isMissionAccessibleForPlayer(
    mission.id,
    params.userId,
    progressMap,
    params.options
  );
  if (!access.accessible) {
    return {
      ok: false,
      code: "MISSION_LOCKED",
      message: access.unlockRequirement ?? "This mission is currently locked.",
      status: 403,
    };
  }

  const totalPuzzles = getServerPuzzlesByMission(mission.id).length;
  let cluesFoundCount = 0;
  let puzzlesSolvedCount = 0;
  let missionCompleted = false;

  if (params.userId && !params.options?.isGuest) {
    const [[clueCountRow], [puzzleCountRow]] = await Promise.all([
      db
        .select({
          count: sql<number>`count(distinct ${discoveredClues.clueId})::integer`,
        })
        .from(discoveredClues)
        .where(
          and(
            eq(discoveredClues.userId, params.userId),
            eq(discoveredClues.missionId, mission.id)
          )
        ),
      db
        .select({
          count: sql<number>`count(distinct ${puzzleCompletions.puzzleId})::integer`,
        })
        .from(puzzleCompletions)
        .where(
          and(
            eq(puzzleCompletions.userId, params.userId),
            eq(puzzleCompletions.missionId, mission.id)
          )
        ),
    ]);
    cluesFoundCount = Number(clueCountRow?.count ?? 0);
    puzzlesSolvedCount = Number(puzzleCountRow?.count ?? 0);
    missionCompleted = progressMap.get(mission.id)?.status === "completed";
  }

  const mcpMission = executeMcpTool("get_mission_learning_objectives", {
    missionId: mission.id,
  });
  const mcpGuidance = executeMcpTool("get_digital_safety_guidance", {
    topic: topicForMissionId(mission.id),
  });

  const prompts = buildReflectionPrompts({
    missionContext: (mcpMission.ok ? mcpMission.data : {}) as Record<
      string,
      unknown
    >,
    safetyGuidance: (mcpGuidance.ok ? mcpGuidance.data : {}) as Record<
      string,
      unknown
    >,
    cluesFoundCount,
    totalClues: mission.clues.length,
    puzzlesSolvedCount,
    totalPuzzles,
    missionCompleted,
    isGuestPreview: !params.userId,
  });

  const provider = params.providerOverride ?? createAiProvider();
  const generated = await provider.generateText({
    systemPrompt: prompts.systemPrompt,
    userPrompt: prompts.userPrompt,
    maxTokens: 520,
    temperature: 0.35,
  });

  if (!generated.ok) {
    return {
      ok: false,
      code: generated.code,
      message: generated.message,
      status: generated.status,
    };
  }

  let parsedJson: unknown = null;
  try {
    parsedJson = JSON.parse(stripJsonCodeFences(generated.text));
  } catch {
    parsedJson = null;
  }

  const validated = reflectionPayloadSchema.safeParse(parsedJson);
  if (validated.success) {
    const safeReflection = sanitizeAiOutput(validated.data.reflection);
    const safeTakeaways = validated.data.keyTakeaways
      .map((item) => sanitizeAiOutput(item))
      .filter((r) => r.ok)
      .map((r) => r.text);

    if (safeReflection.ok && safeTakeaways.length > 0) {
      return {
        ok: true,
        data: {
          missionId: mission.id,
          missionTitle: mission.title,
          reflection: safeReflection.text,
          keyTakeaways: safeTakeaways,
          provider: generated.provider,
          model: generated.model,
        },
      };
    }
  }

  // Fallback if provider returned plain prose instead of strict JSON (still sanitized!)
  const fallbackText = sanitizeAiOutput(generated.text);
  if (!fallbackText.ok) {
    return {
      ok: false,
      code: "AI_INVALID_RESPONSE",
      message:
        "AI reflection returned an unexpected format. Please try again shortly.",
      status: 502,
    };
  }

  return {
    ok: true,
    data: {
      missionId: mission.id,
      missionTitle: mission.title,
      reflection: fallbackText.text,
      keyTakeaways: mission.investigationObjectives.slice(0, 3),
      provider: generated.provider,
      model: generated.model,
    },
  };
}
