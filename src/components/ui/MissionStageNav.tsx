import Link from "next/link";
import { Award, BookOpen, Puzzle, Radar } from "lucide-react";

type MissionStage = "overview" | "simulation" | "puzzles" | "results";

export function MissionStageNav({
  missionId,
  activeStage,
}: {
  missionId: string;
  activeStage: MissionStage;
}) {
  const steps: Array<{
    id: MissionStage;
    stepNum: string;
    label: string;
    href: string;
    icon: typeof BookOpen;
  }> = [
    {
      id: "overview",
      stepNum: "0",
      label: "Briefing",
      href: `/play/${missionId}`,
      icon: BookOpen,
    },
    {
      id: "simulation",
      stepNum: "1",
      label: "Simulation",
      href: `/play/${missionId}/simulation`,
      icon: Radar,
    },
    {
      id: "puzzles",
      stepNum: "2",
      label: "Puzzles",
      href: `/play/${missionId}/puzzles`,
      icon: Puzzle,
    },
    {
      id: "results",
      stepNum: "3",
      label: "Results",
      href: `/play/${missionId}/results`,
      icon: Award,
    },
  ];

  return (
    <nav
      aria-label="Mission stages"
      className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-[#EADCE7] bg-white p-1.5 shadow-xs"
    >
      {steps.map((step) => {
        const Icon = step.icon;
        const active = step.id === activeStage;
        return (
          <Link
            key={step.id}
            href={step.href}
            aria-current={active ? "page" : undefined}
            className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors ${
              active
                ? "bg-[#5B3765] text-white shadow-xs"
                : "text-[#38263D] hover:bg-[#F7EDF3] hover:text-[#5B3765]"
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
