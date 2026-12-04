export type AiProviderKind = "gemini" | "openai";

export type AiHintLevel = 1 | 2 | 3;

export interface AiHintRequest {
  missionId: string;
  puzzleId: string;
  hintLevel: AiHintLevel;
}

export interface AiHintResponse {
  missionId: string;
  puzzleId: string;
  hintLevel: AiHintLevel;
  levelLabel: string;
  hint: string;
  provider: AiProviderKind;
  model: string;
}

export interface AiChatTurn {
  role: "user" | "assistant";
  content: string;
}

export interface AiAssistantRequest {
  question: string;
  missionId?: string;
  history?: AiChatTurn[];
}

export interface AiAssistantResponse {
  reply: string;
  missionId: string | null;
  safetyNotice: boolean;
  redirected: boolean;
  provider: AiProviderKind | "guardrail";
  model: string;
}

export interface AiReflectionRequest {
  missionId: string;
}

export interface AiReflectionResponse {
  missionId: string;
  missionTitle: string;
  reflection: string;
  keyTakeaways: string[];
  provider: AiProviderKind;
  model: string;
}

export interface AiStatusPayload {
  configured: boolean;
  provider: AiProviderKind;
  model: string;
}
