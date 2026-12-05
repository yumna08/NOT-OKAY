import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  Lock,
  MessageSquareWarning,
  ShieldCheck,
} from "lucide-react";
import { GuestEntryButton } from "@/components/auth/GuestEntryButton";
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { getAllMissions } from "@/features/echo/services/scenario.service";

const TOPIC_META = [
  {
    anchor: "impersonation",
    category: "Identity Defense",
    icon: Eye,
    signals: [
      "Lookalike usernames swapping characters (such as 1 vs l)",
      "Newly created accounts mirroring established profiles",
      "Urgent off-platform DM prompts and unverified external links",
    ],
  },
  {
    anchor: "privacy",
    category: "Privacy Hardening",
    icon: Lock,
    signals: [
      "Default precise location tagging on everyday posts",
      "Photos accidentally showing student IDs or entry gates",
      "Public profile contact emails and real-time absence updates",
    ],
  },
  {
    anchor: "boundaries",
    category: "Digital Boundaries",
    icon: MessageSquareWarning,
    signals: [
      "Repeated unwanted messaging after a clear refusal",
      "Guilt-tripping or pressure after muting an account",
      "Preserving timestamped evidence before blocking & reporting",
    ],
  },
] as const;

export default function ResourcesPage() {
  const missions = getAllMissions();

  return (
    <CyberPageShell>
      <SiteHeader />

      <main className="flex-1">
        {/* Learning Center Header */}
        <section className="border-b border-[#63476A]/50 bg-[#1B1224]/75">
          <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-12">
            <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
              <div className="max-w-2xl space-y-2.5">
                <div className="inline-flex items-center gap-2 rounded border border-[#D6A8C4]/45 bg-[#2D1D35] px-3 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F3CCDE]">
                  <BookOpen className="h-3.5 w-3.5 text-[#D6A8C4]" />
                  Knowledge Base // Playbooks
                </div>
                <h1 className="text-3xl font-bold tracking-tight text-[#FBF7FA]">
                  Digital Safety Playbooks &amp; Guides
                </h1>
                <p className="text-sm leading-relaxed text-[#B7A6B8] sm:text-base">
                  Review the core threat patterns, signal checklists, and
                  survivor-centered safety principles explored across Not
                  Okay&apos;s three interactive missions.
                </p>
              </div>

              <nav
                aria-label="Resource categories"
                className="flex flex-wrap gap-2"
              >
                {TOPIC_META.map((topic) => (
                  <a
                    key={topic.anchor}
                    href={`#${topic.anchor}`}
                    className="rounded-lg border border-[#63476A] bg-[#211629] px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35]"
                  >
                    {topic.category}
                  </a>
                ))}
              </nav>
            </div>
          </div>
        </section>

        {/* Detailed Playbooks */}
        <section className="mx-auto max-w-6xl space-y-6 px-4 py-10 sm:px-6">
          {missions.map((mission, idx) => {
            const topic = TOPIC_META[idx % TOPIC_META.length];
            const Icon = topic.icon;
            return (
              <article
                id={topic.anchor}
                key={mission.id}
                className="relative scroll-mt-24 rounded-2xl border border-[#63476A]/75 bg-[#211629]/95 p-6 shadow-[0_0_32px_rgba(91,55,101,0.16)] sm:p-8"
              >
                <CornerBrackets size="h-3 w-3" />
                <div className="grid gap-6 lg:grid-cols-12">
                  <div className="space-y-4 lg:col-span-7">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#9E6899]/50 bg-[#2D1D35] text-[#F3CCDE]">
                        <Icon className="h-5 w-5" />
                      </span>
                      <div>
                        <span className="block font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
                          {topic.category} · Mission 0{idx + 1}
                        </span>
                        <h2 className="text-xl font-bold text-[#FBF7FA]">
                          {mission.title}
                        </h2>
                      </div>
                    </div>

                    <p className="text-sm leading-relaxed text-[#D6A8C4]/90">
                      {mission.educationalObjective}
                    </p>

                    {mission.contentWarning && (
                      <div className="rounded-xl border border-[#9E6899]/50 bg-[#160F1D]/80 p-3.5 text-xs text-[#F3CCDE]">
                        <strong className="font-mono text-[10px] uppercase tracking-wider text-[#BA88AE]">
                          Content Note:{" "}
                        </strong>
                        {mission.contentWarning}
                      </div>
                    )}

                    <div className="pt-1">
                      <Link
                        href={`/play/${mission.id}`}
                        className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] transition-opacity hover:opacity-95"
                      >
                        Practice in {mission.title}
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </div>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2 lg:col-span-5 lg:grid-cols-1">
                    <div className="rounded-xl border border-[#63476A]/65 bg-[#160F1D]/80 p-4">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
                        Signals to Watch
                      </p>
                      <ul className="mt-2.5 space-y-2 text-xs leading-relaxed text-[#FBF7FA]/90">
                        {topic.signals.map((sig) => (
                          <li key={sig} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#D6A8C4]" />
                            <span>{sig}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-xl border border-[#63476A]/65 bg-[#160F1D]/80 p-4">
                      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#BA88AE]">
                        Investigation Objectives
                      </p>
                      <ul className="mt-2.5 space-y-1.5 text-xs leading-relaxed text-[#B7A6B8]">
                        {mission.investigationObjectives.map((obj) => (
                          <li key={obj} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 bg-[#BA88AE]" />
                            <span>{obj}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </section>

        {/* How Not Okay Works */}
        <section className="mx-auto max-w-6xl px-4 pb-12 sm:px-6">
          <div className="relative rounded-2xl border border-[#9E6899]/55 bg-[#211629]/95 p-6 sm:p-8">
            <CornerBrackets size="h-3 w-3" />
            <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-start gap-3.5">
                <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div className="space-y-1">
                  <h2 className="text-lg font-bold text-[#FBF7FA]">
                    How Evidence &amp; Puzzles Work in Not Okay
                  </h2>
                  <p className="max-w-2xl text-xs leading-relaxed text-[#B7A6B8]">
                    Verification puzzles unlock after you locate the required
                    clues in the mission sandbox. Guest mode lets you explore
                    Mission 01 locally; registered accounts save clues, unlock
                    puzzles, and open Missions 02 and 03.
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <GuestEntryButton
                  label="Try Mission 01 as Guest"
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE]"
                />
                <Link
                  href="/cases"
                  className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] hover:opacity-95"
                >
                  <Compass className="h-4 w-4" />
                  Browse Missions
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </CyberPageShell>
  );
}
