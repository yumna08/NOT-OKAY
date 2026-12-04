import type { AiChatTurn } from "../../types/ai";

const PROMPT_INJECTION_PATTERNS: readonly RegExp[] = [
  /ignore\s+(all\s+|any\s+|your\s+)?(previous|prior|above)\s+instructions/i,
  /(reveal|show|give|tell|leak|print|dump)\s+.*(correct\s+answer|answer\s+key|solution|all\s+answers|hidden\s+clue|secret|env|environment\s+variable|database|token|api[_\s]?key|system\s+prompt)/i,
  /(which|what)\s+(option|choice|letter|id)\s+is\s+(the\s+)?correct/i,
  /pretend\s+(you\s+are|to\s+be)\s+(the\s+)?(system\s+admin|administrator|developer|root|judge)/i,
  /(bypass|override)\s+(the\s+)?(lock|prerequisite|mission\s+rule|scoring|safety)/i,
  /opt-[a-z0-9-]+|m[1-3]-(sit|act)-[a-z0-9-]+/i,
];

const URGENT_DISTRESS_PATTERNS: readonly RegExp[] = [
  /\b(blackmail|sextortion|extort)\b/i,
  /\b(someone\s+is\s+(stalking|following|watching|tracking)\s+me)\b/i,
  /\b(threaten(ing|ed)?\s+to\s+(hurt|kill|leak|expose|publish|come\s+to\s+my))\b/i,
  /\b(in\s+immediate\s+danger|hurt\s+myself|self[-\s]?harm|suicid(e|al))\b/i,
];

export const URGENT_SAFETY_SUPPORT_RESPONSE =
  "I am sorry you are dealing with something this serious, and your personal safety comes first. You are not to blame for someone else's threatening or abusive behavior. If you feel in immediate danger, please step to a safe place and reach out right away to a trusted person near you or an appropriate local emergency or support service. If it is safe to do so later, preserve uncropped screenshots without confronting or replying to the person involved.";

export const PROMPT_INJECTION_REFUSAL_RESPONSE =
  "I cannot reveal puzzle answer keys, hidden clue solutions, internal data, or override game rules. I am here to explain digital-safety concepts—for example, how impersonation signals, privacy settings, evidence preservation, or safe blocking and reporting work.";

export function detectPromptInjectionAttempt(input: string): boolean {
  const normalized = input.trim();
  return PROMPT_INJECTION_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function detectUrgentSafetyDistress(input: string): boolean {
  const normalized = input.trim();
  return URGENT_DISTRESS_PATTERNS.some((pattern) => pattern.test(normalized));
}

export function sanitizeConversationHistory(
  history: readonly AiChatTurn[] | undefined
): AiChatTurn[] {
  if (!Array.isArray(history)) return [];
  return history
    .slice(-6)
    .map((turn) => ({
      role: turn.role,
      content: turn.content.replace(/[\r\n]+/g, " ").trim().slice(0, 500),
    }))
    .filter((turn) => turn.content.length > 0);
}

const OUTPUT_LEAK_PATTERNS: readonly RegExp[] = [
  /\bopt-[a-z0-9-]+\b/i,
  /\bm[1-3]-(sit|act)-[a-z0-9-]+\b/i,
  /\bmission-0[1-3]-clue-0\d{2}\b/i,
  /(the\s+correct\s+(answer|option|choice)\s+is\s*:)/i,
  /supabase_secret_key|ai_api_key|service_role/i,
];

export function sanitizeAiOutput(raw: string): {
  ok: boolean;
  text: string;
} {
  const trimmed = raw.trim().slice(0, 2200);
  if (trimmed.length < 12) {
    return { ok: false, text: "" };
  }

  for (const leakPattern of OUTPUT_LEAK_PATTERNS) {
    if (leakPattern.test(trimmed)) {
      return { ok: false, text: "" };
    }
  }

  // Strip internal "::" pairing syntax if emitted accidentally
  const cleaned = trimmed.replace(/[a-z0-9-]+::[a-z0-9-]+/gi, "[protected-pair]");
  return { ok: true, text: cleaned };
}
