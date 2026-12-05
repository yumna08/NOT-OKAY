import Link from "next/link";
import { Award, BookOpen, Lock, Puzzle, Radar } from "lucide-react";

type MissionStage = "overview" | "simulation" | "puzzles" | "results";

export function MissionStageNav({
  missionId,
  activeStage,
  puzzlesUnlocked = true,
  resultsUnlocked = true,
}: {
  missionId: string;
  activeStage: MissionStage;
  puzzlesUnlocked?: boolean;
  resultsUnlocked?: boolean;
}) {
  const steps: Array<{
    id: MissionStage;
    stepNum: string;
    label: string;
    href: string;
    unlocked: boolean;
    icon: typeof BookOpen;
  }> = [
    {
      id: "overview",
      stepNum: "0",
      label: "Briefing",
      href: `/play/${missionId}`,
      unlocked: true,
      icon: BookOpen,
    },
    {
      id: "simulation",
      stepNum: "1",
      label: "Simulation",
      href: `/play/${missionId}/simulation`,
      unlocked: true,
      icon: Radar,
    },
    {
      id: "puzzles",
      stepNum: "2",
      label: "Puzzles",
      href: `/play/${missionId}/puzzles`,
      unlocked: puzzlesUnlocked,
      icon: Puzzle,
    },
    {
      id: "results",
      stepNum: "3",
      label: "Summary",
      href: `/play/${missionId}/results`,
      unlocked: resultsUnlocked,
      icon: Award,
    },
  ];

  return (
    <nav
      aria-label="Mission stages"
      className="flex flex-wrap items-center gap-1.5 rounded-xl border border-[#63476A]/70 bg-[#211629] p-1.5"
    >
      {steps.map((step) => {
        const Icon = step.icon;
        const active = step.id === activeStage;
        if (!step.unlocked && !active) {
          return (
            <span
              key={step.id}
              aria-disabled="true"
              title="Complete previous stage to unlock"
              className="inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#817382]/75"
            >
              <Lock className="h-3 w-3" />
              <span>
                {step.stepNum !== "0" ? `${step.stepNum}. ` : ""}
                {step.label}
              </span>
            </span>
          );
        }

        return (
          <Link
            key={step.id}
            href={step.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] transition-colors ${
              active
                ? "border border-[#D6A8C4]/50 bg-gradient-to-r from-[#5B3765] to-[#9E6899] text-[#FBF7FA]"
                : "text-[#B7A6B8] hover:bg-[#2D1D35] hover:text-[#F3CCDE]"
            }`}
          >
            <Icon className="h-3.5 w-3.5" />
            <span>
              {step.stepNum !== "0" ? `${step.stepNum}. ` : ""}
              {step.label}
            </span>
          </Link>
        );
      })}
    </nav>
  );
}
