import { CheckCircle2, Eye, Lock, Shield, Sparkles } from "lucide-react";
import type { MissionProgressStatus } from "@/types/database";
import type { MissionDifficulty } from "@/features/echo/types/echo.types";

const MISSION_STATUS_STYLES: Record<
  MissionProgressStatus,
  { label: string; className: string; icon: "lock" | "play" | "progress" | "done" }
> = {
  locked: {
    label: "Locked",
    className: "border-[#EADCE7] bg-[#F7EDF3] text-[#817382]",
    icon: "lock",
  },
  unlocked: {
    label: "Available",
    className: "border-[#D6A8C4] bg-[#F3CCDE]/60 text-[#5B3765]",
    icon: "play",
  },
  in_progress: {
    label: "In Progress",
    className: "border-[#BA88AE] bg-[#F3CCDE] text-[#5B3765]",
    icon: "progress",
  },
  completed: {
    label: "Completed",
    className: "border-emerald-200 bg-emerald-50 text-emerald-800",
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
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.className}`}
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
    className: "border-[#EADCE7] bg-[#FBF7FA] text-[#5B3765]",
  },
  intermediate: {
    label: "Intermediate",
    className: "border-[#D6A8C4] bg-[#F7EDF3] text-[#5B3765]",
  },
  advanced: {
    label: "Advanced",
    className: "border-[#9E6899] bg-[#5B3765] text-white",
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
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

export function GuestModeBadge() {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border border-[#D6A8C4] bg-[#F3CCDE]/70 px-3 py-1 text-xs font-semibold text-[#5B3765]">
      <Eye className="h-3.5 w-3.5" />
      Guest Mode (Mission 01 Local)
    </span>
  );
}
