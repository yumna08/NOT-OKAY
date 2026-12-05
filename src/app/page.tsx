import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Eye,
  Gamepad2,
  Lock,
  Puzzle,
  Search,
  ShieldAlert,
  Sparkles,
  Trophy,
} from "lucide-react";
import { BrandShieldLogo } from "@/components/landing/BrandShieldLogo";
import { LandingNavbar } from "@/components/landing/LandingNavbar";
import { SafetyLoopDiagram } from "@/components/landing/SafetyLoopDiagram";
import { CornerBrackets, CyberBackdrop } from "@/components/ui/CyberShell";

const GAME_STEPS = [
  {
    index: "01",
    title: "Scan the feed",
    description:
      "Search profiles, posts, and DMs to collect 4 hidden clues per case.",
  },
  {
    index: "02",
    title: "Solve puzzles",
    description:
      "Verify the clues across 4 quick challenges to lock in your score.",
  },
  {
    index: "03",
    title: "Unlock & level up",
    description:
      "Earn safety badges, view your summary, and unlock the next mission.",
  },
] as const;

const LANDING_MISSIONS = [
  {
    code: "MISSION 01",
    tag: "4 Clues · 4 Puzzles",
    title: "The Hidden Identity",
    description: "Spot lookalike accounts and expose an urgent DM trap.",
    image: "/images/landing/mission-01.jpg",
    imageAlt:
      "Illustration comparing a verified profile against an impersonator profile",
    icon: Eye,
  },
  {
    code: "MISSION 02",
    tag: "4 Clues · 4 Puzzles",
    title: "The Privacy Trap",
    description: "Catch silent location leaks and tighten risky settings.",
    image: "/images/landing/mission-02.jpg",
    imageAlt: "Illustration showing privacy panels securing personal details",
    icon: Lock,
  },
  {
    code: "MISSION 03",
    tag: "4 Clues · 4 Puzzles",
    title: "The Digital Boundary",
    description: "Defend boundaries, document pressure, and block safely.",
    image: "/images/landing/mission-03.jpg",
    imageAlt: "Illustration of protective hands shielding a digital boundary",
    icon: ShieldAlert,
  },
] as const;

export default function HomePage() {
  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#160F1D] text-[#FBF7FA]">
      <CyberBackdrop />

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        <main className="flex-1">
          {/* SECTION 01 — HERO */}
          <section
            aria-labelledby="hero-heading"
            className="relative border-b border-[#63476A]/55"
          >
            <div className="mx-auto grid max-w-6xl gap-8 px-4 py-10 sm:px-6 sm:py-14 lg:grid-cols-12 lg:items-center lg:gap-10 lg:py-16">
              <div className="landing-reveal min-w-0 space-y-5 lg:col-span-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#D6A8C4]/45 bg-[#2D1D35]/90 px-3.5 py-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-[#F3CCDE]">
                  <Gamepad2
                    className="h-3.5 w-3.5 text-[#D6A8C4]"
                    aria-hidden="true"
                  />
                  <span>Digital Safety Mystery Game</span>
                </div>

                <h1
                  id="hero-heading"
                  className="text-3xl font-bold leading-[1.08] tracking-[-0.03em] text-[#FBF7FA] sm:text-5xl lg:text-[3.25rem]"
                >
                  Spot the trap.{" "}
                  <span className="text-[#F3CCDE]">Beat the case.</span>
                </h1>

                <p className="max-w-lg text-base leading-relaxed text-[#B7A6B8]">
                  Investigate simulated social feeds, collect hidden clues, and
                  clear three interactive digital safety missions.
                </p>

                <div className="flex flex-wrap items-center gap-3">
                  <Link
                    href="/register"
                    className="group inline-flex items-center justify-center gap-2 rounded-lg border border-[#D6A8C4]/50 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-6 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF7FA] shadow-[0_0_24px_rgba(158,104,153,0.32)] motion-safe:transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
                  >
                    <span>Start Playing</span>
                    <ArrowRight
                      className="h-4 w-4 motion-safe:transition-transform group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </Link>

                  <Link
                    href="/login"
                    className="inline-flex items-center justify-center rounded-lg border border-[#63476A] bg-[#211629] px-5 py-3 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F3CCDE] motion-safe:transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
                  >
                    Login
                  </Link>
                </div>

                <div className="grid grid-cols-3 gap-3 border-t border-[#63476A]/55 pt-4 font-mono">
                  <div>
                    <p className="text-lg font-bold text-[#F3CCDE]">03</p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#B7A6B8]">
                      Missions
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-[#F3CCDE]">12</p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#B7A6B8]">
                      Hidden Clues
                    </p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-[#F3CCDE]">12</p>
                    <p className="text-[10px] uppercase tracking-[0.14em] text-[#B7A6B8]">
                      Puzzles
                    </p>
                  </div>
                </div>
              </div>

              {/* Hero Gamified Visual Frame */}
              <div className="landing-reveal-delay min-w-0 lg:col-span-6">
                <div className="relative rounded-2xl border border-[#D6A8C4]/50 bg-[#211629]/95 p-3.5 shadow-[0_0_60px_rgba(158,104,153,0.3)] sm:p-4">
                  <CornerBrackets />

                  <div className="mb-3 flex items-center justify-between gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em]">
                    <span className="inline-flex items-center gap-2 text-[#F3CCDE]">
                      <span
                        aria-hidden="true"
                        className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                      />
                      <Sparkles className="h-3 w-3 text-[#D6A8C4]" aria-hidden="true" />
                      Quest Console // LVL 01
                    </span>
                    <span className="inline-flex items-center gap-1 rounded-full border border-[#D6A8C4]/45 bg-[#5B3765]/75 px-2.5 py-0.5 text-[#FBF7FA]">
                      <Trophy className="h-3 w-3 text-[#F3CCDE]" aria-hidden="true" />
                      +300 XP
                    </span>
                  </div>

                  <div className="relative overflow-hidden rounded-xl border border-[#63476A]/80 bg-[#160F1D]">
                    <Image
                      src="/images/landing/hero-game.jpg"
                      alt="Stylized isometric cyber-detective game console with glowing shield, profile cards, magnifying lens, padlock, and XP bars"
                      width={1200}
                      height={896}
                      priority
                      className="h-auto w-full object-cover"
                    />
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-center justify-between bg-gradient-to-t from-[#160F1D]/95 via-[#160F1D]/60 to-transparent px-3.5 pb-2.5 pt-8 font-mono text-[10px] uppercase tracking-wider">
                      <span className="rounded border border-[#D6A8C4]/45 bg-[#2D1D35]/90 px-2 py-0.5 font-semibold text-[#F3CCDE]">
                        Mission 01 · Unlocked
                      </span>
                      <span className="text-[#D6A8C4]">
                        4 Clues · 4 Puzzles
                      </span>
                    </div>
                  </div>

                  <div className="mt-3 space-y-2.5 rounded-xl border border-[#63476A]/65 bg-[#160F1D]/90 p-3">
                    <div className="flex items-center justify-between font-mono text-[10px] uppercase tracking-wider">
                      <span className="text-[#B7A6B8]">Case Progress</span>
                      <span className="font-semibold text-[#F3CCDE]">Stage 1 / 3</span>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2D1D35]">
                      <div className="h-full w-1/3 rounded-full bg-gradient-to-r from-[#9E6899] via-[#D6A8C4] to-[#F3CCDE]" />
                    </div>
                    <div className="grid grid-cols-3 gap-2 pt-0.5 font-mono text-[10px] uppercase tracking-wider">
                      <div className="flex items-center justify-center gap-1.5 rounded-lg border border-[#D6A8C4]/55 bg-[#2D1D35] px-2 py-2 text-[#F3CCDE]">
                        <Search className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>01 · Scan</span>
                      </div>
                      <div className="flex items-center justify-center gap-1.5 rounded-lg border border-[#63476A]/60 bg-[#211629]/80 px-2 py-2 text-[#B7A6B8]">
                        <Puzzle className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>02 · Solve</span>
                      </div>
                      <div className="flex items-center justify-center gap-1.5 rounded-lg border border-[#63476A]/60 bg-[#211629]/80 px-2 py-2 text-[#B7A6B8]">
                        <Trophy className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>03 · Badge</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECTION 02 — HOW TO PLAY (SHORT) */}
          <section
            id="about"
            aria-labelledby="about-heading"
            className="border-b border-[#63476A]/55 bg-[#1B1224]/85 py-10 sm:py-14"
          >
            <div className="mx-auto max-w-6xl space-y-6 px-4 sm:px-6">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#BA88AE]">
                    How To Play
                  </p>
                  <h2
                    id="about-heading"
                    className="mt-1 text-2xl font-bold tracking-tight text-[#FBF7FA] sm:text-3xl"
                  >
                    Clear every case in three steps.
                  </h2>
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {GAME_STEPS.map((step) => (
                  <div
                    key={step.index}
                    className="rounded-xl border border-[#63476A]/75 bg-[#211629]/90 p-5"
                  >
                    <span className="font-mono text-xs font-bold tracking-widest text-[#F3CCDE]">
                      STEP {step.index}
                    </span>
                    <h3 className="mt-2 text-base font-semibold text-[#FBF7FA]">
                      {step.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#B7A6B8]">
                      {step.description}
                    </p>
                  </div>
                ))}
              </div>

              <SafetyLoopDiagram />
            </div>
          </section>

          {/* SECTION 03 — THREE MISSIONS + FINAL CTA */}
          <section
            id="missions"
            aria-labelledby="missions-heading"
            className="py-10 sm:py-14"
          >
            <div className="mx-auto max-w-6xl space-y-8 px-4 sm:px-6">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.2em] text-[#BA88AE]">
                    Mission Select
                  </p>
                  <h2
                    id="missions-heading"
                    className="mt-1 text-2xl font-bold tracking-tight text-[#FBF7FA] sm:text-3xl"
                  >
                    Three playable missions.
                  </h2>
                </div>
              </div>

              <div className="grid gap-5 md:grid-cols-3">
                {LANDING_MISSIONS.map((mission) => {
                  const Icon = mission.icon;
                  return (
                    <article
                      key={mission.code}
                      className="group overflow-hidden rounded-xl border border-[#63476A]/80 bg-[#211629]/95 transition-colors hover:border-[#D6A8C4]/70"
                    >
                      <div className="overflow-hidden border-b border-[#63476A]/65 bg-[#160F1D]">
                        <Image
                          src={mission.image}
                          alt={mission.imageAlt}
                          width={1376}
                          height={768}
                          className="aspect-video h-auto w-full object-cover motion-safe:transition-transform motion-safe:duration-300 group-hover:scale-[1.02]"
                        />
                      </div>

                      <div className="space-y-2 p-4">
                        <div className="flex items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-wider">
                          <span className="inline-flex items-center gap-1 text-[#F3CCDE]">
                            <Icon className="h-3 w-3" aria-hidden="true" />
                            {mission.code}
                          </span>
                          <span className="text-[#BA88AE]">{mission.tag}</span>
                        </div>

                        <h3 className="text-base font-bold text-[#FBF7FA]">
                          {mission.title}
                        </h3>
                        <p className="text-xs leading-relaxed text-[#B7A6B8]">
                          {mission.description}
                        </p>
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Compact CTA */}
              <div className="relative flex flex-col justify-between gap-4 rounded-2xl border border-[#BA88AE]/60 bg-gradient-to-r from-[#211629] via-[#2D1D35] to-[#211629] px-6 py-6 sm:flex-row sm:items-center sm:px-8">
                <CornerBrackets size="h-3 w-3" />
                <div>
                  <h3 className="text-lg font-bold text-[#FBF7FA]">
                    Ready to start Mission 01?
                  </h3>
                  <p className="text-xs text-[#B7A6B8]">
                    Create your account to play, earn badges, and unlock all
                    cases.
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-3">
                  <Link
                    href="/register"
                    className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/50 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF7FA] hover:opacity-95"
                  >
                    <span>Sign Up</span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href="/login"
                    className="rounded-lg border border-[#63476A] bg-[#160F1D] px-4 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F3CCDE] hover:border-[#BA88AE]"
                  >
                    Login
                  </Link>
                </div>
              </div>

              <footer className="flex flex-col items-start justify-between gap-3 border-t border-[#63476A]/45 pt-5 text-xs text-[#B7A6B8] sm:flex-row sm:items-center">
                <div className="flex items-center gap-2">
                  <BrandShieldLogo className="h-5 w-5 shrink-0" />
                  <span className="font-mono font-semibold tracking-[0.16em] text-[#FBF7FA]">
                    NOT OKAY
                  </span>
                </div>
                <div className="flex items-center gap-5 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F3CCDE]">
                  <Link href="/register" className="hover:text-white">
                    Sign Up
                  </Link>
                  <Link href="/login" className="hover:text-white">
                    Login
                  </Link>
                </div>
              </footer>
            </div>
          </section>
        </main>
      </div>
    </div>
  );
}
