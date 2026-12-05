"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  AlertTriangle,
  Bot,
  Maximize2,
  MessageCircle,
  Minimize2,
  RotateCcw,
  Send,
  ShieldCheck,
  X,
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
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<
    Array<AiChatTurn & { safetyNotice?: boolean }>
  >([]);
  const [question, setQuestion] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open && scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [open, messages, loading]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open]);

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

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label="Open ECHO AI Chatbot"
        className="group fixed bottom-5 right-5 z-40 flex items-center gap-3 rounded-full border border-[#D6A8C4]/55 bg-[#211629]/95 py-2.5 pl-3 pr-4 text-left shadow-[0_12px_36px_rgba(10,5,16,0.75)] backdrop-blur-md transition-all hover:scale-[1.02] hover:border-[#F3CCDE] hover:bg-[#2D1D35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
      >
        <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#D6A8C4]/50 bg-gradient-to-br from-[#5B3765] to-[#9E6899] text-[#FBF7FA] shadow-[0_0_18px_rgba(214,168,196,0.3)]">
          <Bot className="h-5 w-5" />
          <span
            aria-hidden="true"
            className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-[#211629] bg-emerald-400"
          />
        </span>
        <span className="pr-1">
          <span className="flex items-center gap-1.5 text-xs font-semibold text-[#FBF7FA]">
            ECHO AI Assistant
            <Maximize2 className="h-3 w-3 text-[#D6A8C4] transition-transform group-hover:scale-110" />
          </span>
          <span className="block text-[11px] text-[#B7A6B8]">
            {messages.length > 0
              ? `${messages.length} messages · Click to expand`
              : "Click to chat"}
          </span>
        </span>
      </button>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="ai-learning-assistant-heading"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#160F1D]/80 p-3 backdrop-blur-sm sm:p-6"
    >
      <div
        aria-hidden="true"
        className="absolute inset-0"
        onClick={() => setOpen(false)}
      />

      <section className="relative z-10 flex h-[84vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#D6A8C4]/50 bg-[#211629] shadow-[0_24px_80px_rgba(8,4,12,0.9)]">
        {/* Chatbot Header */}
        <header className="flex items-center justify-between gap-3 border-b border-[#63476A]/70 bg-[#160F1D]/95 px-5 py-3.5">
          <div className="flex items-center gap-3">
            <span className="relative flex h-10 w-10 items-center justify-center rounded-full border border-[#D6A8C4]/45 bg-gradient-to-br from-[#5B3765] to-[#9E6899] text-[#FBF7FA]">
              <Bot className="h-5 w-5" />
              <span
                aria-hidden="true"
                className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#160F1D] bg-emerald-400"
              />
            </span>
            <div>
              <h2
                id="ai-learning-assistant-heading"
                className="text-sm font-semibold text-[#FBF7FA] sm:text-base"
              >
                ECHO Learning Assistant
              </h2>
              <p className="text-[11px] text-[#B7A6B8]">
                Digital safety chatbot
                {missionTitle ? ` · ${missionTitle}` : ""}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setErrorMsg(null);
                }}
                aria-label="Clear assistant conversation"
                title="Clear conversation"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#211629] px-2.5 py-1.5 font-mono text-[11px] text-[#D6A8C4] transition-colors hover:border-[#BA88AE] hover:text-[#FBF7FA]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Clear</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Minimize chatbot"
              title="Minimize"
              className="rounded-lg border border-[#63476A] bg-[#211629] p-2 text-[#D6A8C4] transition-colors hover:border-[#BA88AE] hover:text-[#FBF7FA]"
            >
              <Minimize2 className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close chatbot"
              title="Close"
              className="rounded-lg border border-[#63476A] bg-[#211629] p-2 text-[#D6A8C4] transition-colors hover:border-[#BA88AE] hover:text-[#FBF7FA]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        {/* Maximized Scrollable Chat Area */}
        <div
          ref={scrollRef}
          aria-live="polite"
          className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6"
        >
          {/* Welcome Bot Greeting */}
          <div className="flex items-start gap-3">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[#D6A8C4]/40 bg-[#2D1D35] text-[#F3CCDE]">
              <MessageCircle className="h-4 w-4" />
            </span>
            <div className="max-w-[85%] rounded-2xl rounded-tl-sm border border-[#63476A]/80 bg-[#2D1D35] px-4 py-3 text-xs leading-relaxed text-[#FBF7FA] sm:text-sm">
              <p>
                Hi! Ask me any general digital safety question while you explore
                {missionTitle ? ` ${missionTitle}` : ""}. I explain safety
                concepts clearly without giving away puzzle answers.
              </p>

              <div className="mt-3 flex flex-wrap gap-2">
                {STARTER_QUESTIONS.map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendQuestion(q)}
                    className="rounded-lg border border-[#9E6899]/50 bg-[#160F1D]/85 px-3 py-1.5 text-left text-xs text-[#F3CCDE] transition-colors hover:border-[#F3CCDE] hover:bg-[#5B3765]/50 disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {messages.map((msg, idx) => (
            <div
              key={`${msg.role}-${idx}`}
              className={`flex ${
                msg.role === "user" ? "justify-end" : "justify-start"
              }`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-4 py-3 text-xs leading-relaxed sm:text-sm ${
                  msg.role === "user"
                    ? "rounded-tr-sm border border-[#D6A8C4]/45 bg-[#5B3765] text-[#FBF7FA]"
                    : msg.safetyNotice
                      ? "rounded-tl-sm border border-amber-400/45 bg-amber-500/15 text-amber-100"
                      : "rounded-tl-sm border border-[#63476A]/80 bg-[#2D1D35] text-[#FBF7FA]"
                }`}
              >
                <p className="mb-1 flex items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-[#D6A8C4]">
                  {msg.role === "assistant" && (
                    <ShieldCheck className="h-3.5 w-3.5 text-[#F3CCDE]" />
                  )}
                  {msg.role === "user" ? "You" : "ECHO Assistant"}
                </p>
                <p className="whitespace-pre-line">{msg.content}</p>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="rounded-2xl rounded-tl-sm border border-[#63476A]/70 bg-[#2D1D35] px-4 py-2.5 text-xs italic text-[#D6A8C4]">
                Thinking about digital-safety guidance...
              </div>
            </div>
          )}

          {errorMsg && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-amber-400/40 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-100"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
              <span>{errorMsg}</span>
            </div>
          )}
        </div>

        {/* Chat Input Footer */}
        <form
          onSubmit={handleSubmit}
          className="flex items-center gap-2.5 border-t border-[#63476A]/70 bg-[#160F1D]/95 p-4"
        >
          <input
            type="text"
            value={question}
            disabled={loading}
            maxLength={600}
            autoFocus
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a digital safety question..."
            aria-label="Ask the ECHO Learning Assistant"
            className="min-w-0 flex-1 rounded-xl border border-[#63476A] bg-[#211629] px-4 py-2.5 text-sm text-[#FBF7FA] placeholder:text-[#B7A6B8]/70 focus:border-[#D6A8C4] focus:outline-none focus:ring-2 focus:ring-[#9E6899]/40 disabled:opacity-60"
          />
          <button
            type="submit"
            disabled={loading || question.trim().length < 2}
            aria-label="Send question"
            className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-[#D6A8C4]/50 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-wider text-[#FBF7FA] transition-opacity hover:opacity-95 disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Send className="h-4 w-4" />
            <span className="hidden sm:inline">Send</span>
          </button>
        </form>
      </section>
    </div>
  );
}
