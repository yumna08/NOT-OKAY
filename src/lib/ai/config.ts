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
const DEFAULT_OPENAI_BASE_URL = "https://api.openai.com/v1";
const DEFAULT_TIMEOUT_MS = 12_000;

export function getAiRuntimeConfig(
  env: Record<string, string | undefined> = process.env
): AiRuntimeConfig {
  const rawProvider = (env.AI_PROVIDER ?? "gemini").trim().toLowerCase();
  const provider: AiProviderKind =
    rawProvider === "openai" ? "openai" : "gemini";

  const apiKey = (env.AI_API_KEY ?? env.GEMINI_API_KEY ?? env.OPENAI_API_KEY ?? "").trim();

  const defaultModel =
    provider === "openai" ? DEFAULT_OPENAI_MODEL : DEFAULT_GEMINI_MODEL;
  const model = (env.AI_MODEL ?? "").trim() || defaultModel;

  const baseUrl =
    (env.AI_BASE_URL ?? "").trim() ||
    (provider === "openai"
      ? DEFAULT_OPENAI_BASE_URL
      : "https://generativelanguage.googleapis.com/v1beta");

  const parsedTimeout = Number(env.AI_TIMEOUT_MS ?? DEFAULT_TIMEOUT_MS);
  const timeoutMs =
    Number.isFinite(parsedTimeout) && parsedTimeout >= 2000 && parsedTimeout <= 60_000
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
