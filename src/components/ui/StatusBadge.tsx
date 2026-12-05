import { CheckCircle2, Eye, Lock, Shield, Sparkles } from "lucide-react";
import type { MissionProgressStatus } from "@/types/database";
import type { MissionDifficulty } from "@/features/echo/types/echo.types";

const MISSION_STATUS_STYLES: Record<
  MissionProgressStatus,
  { label: string; className: string; icon: "lock" | "play" | "progress" | "done" }
> = {
  locked: {
    label: "Locked",
    className: "border-[#63476A]/80 bg-[#160F1D] text-[#B7A6B8]",
    icon: "lock",
  },
  unlocked: {
    label: "Unlocked",
    className: "border-[#D6A8C4]/60 bg-[#2D1D35] text-[#F3CCDE]",
    icon: "play",
  },
  in_progress: {
    label: "In Progress",
    className: "border-[#BA88AE] bg-[#5B3765]/75 text-[#FBF7FA]",
    icon: "progress",
  },
  completed: {
    label: "Completed",
    className: "border-emerald-400/45 bg-emerald-950/60 text-emerald-300",
    icon: "done",
  },
};

export function MissionStatusBadge({
  status,
}: {
  status: MissionProgressStatus;
}) {
  const cfg = MISSION_STATUS_STYLES[status] ?? MISSION_STATUS_STYLES.locked;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded border px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] ${cfg.className}`}
    >
      {cfg.icon === "lock" && <Lock className="h-3 w-3" />}
      {cfg.icon === "done" && <CheckCircle2 className="h-3 w-3" />}
      {cfg.icon === "progress" && <Sparkles className="h-3 w-3" />}
      {cfg.icon === "play" && <Shield className="h-3 w-3" />}
      {cfg.label}
    </span>
  );
}

const DIFFICULTY_STYLES: Record<
  MissionDifficulty,
  { label: string; className: string }
> = {
  beginner: {
    label: "Beginner",
    className: "border-[#63476A] bg-[#2D1D35]/70 text-[#D6A8C4]",
  },
  intermediate: {
    label: "Intermediate",
    className: "border-[#9E6899]/70 bg-[#5B3765]/50 text-[#F3CCDE]",
  },
  advanced: {
    label: "Advanced",
    className: "border-[#D6A8C4]/65 bg-[#5B3765] text-[#FBF7FA]",
  },
};

export function DifficultyBadge({
  difficulty,
}: {
  difficulty: MissionDifficulty;
}) {
  const cfg = DIFFICULTY_STYLES[difficulty] ?? DIFFICULTY_STYLES.beginner;
  return (
    <span
      className={`inline-flex items-center rounded border px-2.5 py-0.5 font-mono text-[10px] font-medium uppercase tracking-[0.14em] ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

export function GuestModeBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded border border-[#D6A8C4]/50 bg-[#2D1D35] px-2.5 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3CCDE]">
      <Eye className="h-3.5 w-3.5 text-[#D6A8C4]" />
      Guest Mode (Mission 01 Local)
    </span>
  );
}
