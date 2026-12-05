import type { AiProviderKind } from "../../types/ai";

export interface AiRuntimeConfig {
  provider: AiProviderKind;
  apiKey: string;
  model: string;
  baseUrl: string;
  timeoutMs: number;
  isConfigured: boolean;
}

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";
const DEFAULT_OPENAI_MODEL = "gpt-4o-mini";
const DEFAULT_GROQ_MODEL = "openai/gpt-oss-20b";
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_GROQ_BASE_URL = "https://api.groq.com/openai/v1";
const DEFAULT_TIMEOUT_MS = 12_000;

export function getAiRuntimeConfig(
  env: Record<string, string | undefined> = process.env
): AiRuntimeConfig {
  const rawProvider = (
    env.AI_PROVIDER ?? (env.GROQ_API_KEY ? "groq" : "gemini")
  )
    .trim()
    .toLowerCase();

  const isGroq = rawProvider === "groq";
  const provider: AiProviderKind =
    rawProvider === "openai" || isGroq ? "openai" : "gemini";

  const apiKey = (
    env.AI_API_KEY ??
    env.GROQ_API_KEY ??
    env.GEMINI_API_KEY ??
    env.OPENAI_API_KEY ??
    ""
  ).trim();

  const defaultModel = isGroq
    ? DEFAULT_GROQ_MODEL
    : provider === "openai"
      ? DEFAULT_OPENAI_MODEL
      : DEFAULT_GEMINI_MODEL;

  const model = (env.AI_MODEL ?? "").trim() || defaultModel;

  const defaultBaseUrl = isGroq
    ? DEFAULT_GROQ_BASE_URL
    : provider === "openai"
      ? DEFAULT_OPENAI_BASE_URL
      : "https://generativelanguage.googleapis.com/v1beta";

  const baseUrl = (env.AI_BASE_URL ?? "").trim() || defaultBaseUrl;

  const parsedTimeout = Number(env.AI_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(parsedTimeout) &&
      parsedTimeout >= 2000 &&
      parsedTimeout <= 60_000
      ? Math.round(parsedTimeout)
      : DEFAULT_TIMEOUT_MS;

  return {
    provider,
    apiKey,
    model,
    baseUrl: baseUrl.replace(/\/+$/, ""),
    timeoutMs,
    isConfigured: apiKey.length > 0,
  };
}