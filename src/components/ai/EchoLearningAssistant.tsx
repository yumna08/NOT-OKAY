"use client";

import { useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bot,
  RotateCcw,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { AiAssistantResponse, AiChatTurn } from "@/types/ai";

interface EchoLearningAssistantProps {
  missionId?: string;
  missionTitle?: string;
}

interface AssistantApiEnvelope {
  data?: AiAssistantResponse;
  error?: { code: string; message: string };
}

const STARTER_QUESTIONS: readonly string[] = [
  "What is online impersonation?",
  "Why is sharing live location risky?",
  "Why should I preserve evidence?",
  "Blocking vs. reporting someone?",
];

export function EchoLearningAssistant({
  missionId,
  missionTitle,
}: EchoLearningAssistantProps) {
  const [messages, setMessages] = useState<
    Array<AiChatTurn & { safetyNotice?: boolean }>
  >([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sendQuestion = async (rawText: string) => {
    const clean = rawText.trim();
    if (clean.length < 2 || loading) return;

    setLoading(true);
    setErrorMsg(null);
    const historyToSend: AiChatTurn[] = messages
      .slice(-6)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) => [...prev, { role: "user", content: clean }]);
    setQuestion("");

    try {
      const res = await fetch("/api/ai/assistant", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: clean,
          ...(missionId ? { missionId } : {}),
          ...(historyToSend.length > 0 ? { history: historyToSend } : {}),
        }),
      });
      const json = (await res.json()) as AssistantApiEnvelope;

      if (!res.ok || !json.data) {
        setErrorMsg(
          json.error?.message ??
            "AI learning assistance is currently unavailable. You can still investigate all EchoSpace clues safely."
        );
        return;
      }

      setMessages((prev) => [
        ...prev,
        {
          role: "assistant",
          content: json.data!.reply,
          safetyNotice: json.data!.safetyNotice,
        },
      ]);
    } catch {
      setErrorMsg(
        "Unable to reach the AI learning assistant right now. Please try again shortly."
      );
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void sendQuestion(question);
  };

  return (
    <section
      aria-labelledby="ai-learning-assistant-heading"
      className="rounded-2xl border border-sky-500/35 bg-slate-900/85 p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full border border-sky-500/35 bg-sky-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-sky-200">
            <Sparkles className="h-3 w-3" />
            AI Tutor · Educational Only
          </span>
          <h2
            id="ai-learning-assistant-heading"
            className="mt-1.5 flex items-center gap-2 text-sm font-semibold text-white"
          >
            <Bot className="h-4 w-4 text-sky-400" />
            ECHO Learning Assistant
          </h2>
          <p className="mt-1 text-xs leading-relaxed text-slate-400">
            Ask plain-language questions about digital safety
            {missionTitle ? ` while exploring ${missionTitle}` : ""}. Never
            reveals puzzle answers.
          </p>
        </div>

        {messages.length > 0 && (
          <button
            type="button"
            onClick={() => {
              setMessages([]);
              setErrorMsg(null);
            }}
            aria-label="Clear assistant conversation"
            title="Clear conversation"
            className="rounded-lg border border-slate-700 bg-slate-950/80 p-1.5 text-slate-400 transition-colors hover:border-slate-600 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {messages.length === 0 ? (
        <div className="mt-3 space-y-2">
          <p className="text-[11px] font-medium text-slate-400">
            Suggested questions:
          </p>
          <div className="flex flex-wrap gap-1.5">
            {STARTER_QUESTIONS.map((q) => (
              <button
                key={q}
                type="button"
                disabled={loading}
                onClick={() => void sendQuestion(q)}
                className="rounded-lg border border-slate-800 bg-slate-950/80 px-2.5 py-1.5 text-left text-[11px] text-slate-200 transition-colors hover:border-sky-500/40 hover:text-white disabled:opacity-50"
              >
                {q}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div
          aria-live="polite"
          className="mt-3 max-h-60 space-y-2.5 overflow-y-auto rounded-xl border border-slate-800/80 bg-slate-950/70 p-3"
        >
          {messages.map((msg, idx) => (
            <div
              key={`${msg.role}-${idx}`}
              className={`rounded-xl px-3 py-2 text-xs leading-relaxed ${
                msg.role === "user"
                  ? "ml-4 border border-violet-500/30 bg-violet-600/20 text-violet-100"
                  : msg.safetyNotice
                    ? "mr-2 border border-amber-500/35 bg-amber-500/10 text-amber-100"
                    : "mr-2 border border-sky-500/25 bg-slate-900 text-slate-200"
              }`}
            >
              <p className="mb-0.5 flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                {msg.role === "assistant" && (
                  <ShieldCheck className="h-3 w-3 text-sky-300" />
                )}
                {msg.role === "user" ? "You" : "AI Learning Tutor"}
              </p>
              <p className="whitespace-pre-line">{msg.content}</p>
            </div>
          ))}
          {loading && (
            <p className="text-xs italic text-sky-300">
              Thinking about digital-safety guidance...
            </p>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="mt-3 flex items-start gap-2 rounded-xl border border-amber-500/30 bg-amber-500/10 p-2.5 text-xs leading-relaxed text-amber-100"
        >
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
          <span>{errorMsg}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="mt-3 flex items-center gap-2">
        <input
          type="text"
          value={question}
          disabled={loading}
          maxLength={600}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask a digital safety question..."
          aria-label="Ask the ECHO Learning Assistant"
          className="min-w-0 flex-1 rounded-xl border border-slate-800 bg-slate-950/90 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-sky-500/60 focus:outline-none focus:ring-2 focus:ring-sky-500/20 disabled:opacity-60"
        />
        <button
          type="submit"
          disabled={loading || question.trim().length < 2}
          aria-label="Send question"
          className="inline-flex shrink-0 items-center justify-center rounded-xl bg-sky-500 px-3 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-300"
        >
          <Send className="h-3.5 w-3.5" />
        </button>
      </form>
    </section>
  );
}
