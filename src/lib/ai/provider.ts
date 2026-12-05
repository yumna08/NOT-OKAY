import type { AiProviderKind } from "../../types/ai";
import { getAiRuntimeConfig, type AiRuntimeConfig } from "./config";

export interface AiGenerationInput {
  systemPrompt: string;
  userPrompt: string;
  maxTokens?: number;
  temperature?: number;
}

export type AiGenerationResult =
  | {
    ok: true;
    text: string;
    provider: AiProviderKind;
    model: string;
  }
  | {
    ok: false;
    code:
    | "AI_NOT_CONFIGURED"
    | "AI_TIMEOUT"
    | "AI_PROVIDER_ERROR"
    | "AI_INVALID_RESPONSE";
    message: string;
    status: number;
  };

export interface AiProviderClient {
  generateText: (input: AiGenerationInput) => Promise<AiGenerationResult>;
}

function extractGeminiText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const candidates = (payload as { candidates?: unknown[] }).candidates;
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  const first = candidates[0] as {
    content?: { parts?: Array<{ text?: unknown }> };
  };
  const parts = first?.content?.parts;
  if (!Array.isArray(parts)) return null;
  const joined = parts
    .map((p) => (typeof p?.text === "string" ? p.text : ""))
    .join("")
    .trim();
  return joined.length > 0 ? joined : null;
}

function extractOpenAiText(payload: unknown): string | null {
  if (!payload || typeof payload !== "object") return null;
  const choices = (payload as { choices?: unknown[] }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0] as { message?: { content?: unknown } };
  const text = first?.message?.content;
  return typeof text === "string" && text.trim().length > 0 ? text.trim() : null;
}

export function createAiProvider(
  configOverride?: AiRuntimeConfig,
  fetchImpl: typeof fetch = fetch
): AiProviderClient {
  const config = configOverride ?? getAiRuntimeConfig();

  return {
    async generateText(input: AiGenerationInput): Promise<AiGenerationResult> {
      if (!config.isConfigured) {
        return {
          ok: false,
          code: "AI_NOT_CONFIGURED",
          message:
            "AI learning assistance is not configured on this server (AI_API_KEY is unset). Predefined hints and all ECHO missions remain fully playable.",
          status: 503,
        };
      }

      const controller = new AbortController();
      const timeoutHandle = setTimeout(() => {
        controller.abort();
      }, config.timeoutMs);

      const requestUrl =
        config.provider === "openai"
          ? `${config.baseUrl}/chat/completions`
          : `${config.baseUrl}/models/${encodeURIComponent(
            config.model
          )}:generateContent?key=${encodeURIComponent(config.apiKey)}`;

      try {
        let response: Response;

        if (config.provider === "openai") {
          response = await fetchImpl(requestUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${config.apiKey}`,
            },
            signal: controller.signal,
            body: JSON.stringify({
              model: config.model,
              temperature: input.temperature ?? 0.4,
              max_tokens: input.maxTokens ?? 450,
              messages: [
                { role: "system", content: input.systemPrompt },
                { role: "user", content: input.userPrompt },
              ],
            }),
          });
        } else {
          response = await fetchImpl(requestUrl, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            signal: controller.signal,
            body: JSON.stringify({
              systemInstruction: {
                parts: [{ text: input.systemPrompt }],
              },
              contents: [
                {
                  role: "user",
                  parts: [{ text: input.userPrompt }],
                },
              ],
              generationConfig: {
                temperature: input.temperature ?? 0.4,
                maxOutputTokens: input.maxTokens ?? 450,
              },
            }),
          });
        }

        if (!response.ok) {
          const errorBody = await response.text().catch(() => "");
          console.error("[AI Provider Error]", {
            provider: config.provider,
            url: config.provider === "openai" ? requestUrl : config.baseUrl,
            model: config.model,
            status: response.status,
            body: errorBody,
          });
          return {
            ok: false,
            code: "AI_PROVIDER_ERROR",
            message: `AI provider returned ${response.status}: ${errorBody || "Request failed"
              }`,
            status: 502,
          };
        }

        let payload: unknown;
        try {
          payload = await response.json();
        } catch {
          return {
            ok: false,
            code: "AI_INVALID_RESPONSE",
            message:
              "Received an unreadable response from the AI service. Please try again.",
            status: 502,
          };
        }

        const text =
          config.provider === "openai"
            ? extractOpenAiText(payload)
            : extractGeminiText(payload);

        if (!text) {
          return {
            ok: false,
            code: "AI_INVALID_RESPONSE",
            message:
              "AI did not return a valid educational explanation. Please rephrase or try again.",
            status: 502,
          };
        }

        return {
          ok: true,
          text,
          provider: config.provider,
          model: config.model,
        };
      } catch (err) {
        console.error("[AI Fetch Exception]", {
          provider: config.provider,
          baseUrl: config.baseUrl,
          model: config.model,
          err,
        });
        const isAbort =
          err instanceof Error &&
          (err.name === "AbortError" ||
            err.message.toLowerCase().includes("abort"));
        if (isAbort) {
          return {
            ok: false,
            code: "AI_TIMEOUT",
            message:
              "AI assistant timed out waiting for a response. Please try again shortly.",
            status: 504,
          };
        }
        return {
          ok: false,
          code: "AI_PROVIDER_ERROR",
          message: `Unable to reach the AI learning service: ${err instanceof Error ? err.message : String(err)
            }`,
          status: 502,
        };
      } finally {
        clearTimeout(timeoutHandle);
      }
    },
  };
}