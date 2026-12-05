import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  Compass,
  Eye,
  HeartHandshake,
  Lock,
  Puzzle,
  Radar,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  UserCheck,
  Users,
} from "lucide-react";
import { GuestEntryButton } from "@/components/auth/GuestEntryButton";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { DifficultyBadge } from "@/components/ui/StatusBadge";
import { getAllMissions } from "@/features/echo/services/scenario.service";

const GBV_FORMS = [
  {
    title: "Physical & psychological harm",
    description:
      "Behaviors that threaten physical safety or erode emotional wellbeing, confidence, and personal autonomy.",
  },
  {
    title: "Emotional abuse & intimidation",
    description:
      "Patterns of belittling, guilt-tripping, public embarrassment, or isolating someone from trusted support.",
  },
  {
    title: "Harassment & threats",
    description:
      "Repeated unwanted contact, hostile messages, or direct and implied threats meant to cause fear.",
  },
  {
    title: "Coercive & controlling behavior",
    description:
      "Pressuring someone to comply, share private details, or accept ongoing monitoring under manipulative pretexts.",
  },
  {
    title: "Technology-facilitated abuse",
    description:
      "Using digital tools, social platforms, and connected accounts to extend control, impersonation, or harassment online.",
  },
] as const;

const TFGBV_EXAMPLES = [
  {
    title: "Cyberstalking",
    detail:
      "Persistent tracking of online activity, check-ins, or movements across social platforms.",
  },
  {
    title: "Online harassment",
    detail:
      "Coordinated hostility, pile-ons, unwanted contact, or repeated intrusive messaging.",
  },
  {
    title: "Impersonation & fake accounts",
    detail:
      "Creating lookalike profiles to deceive peers, damage reputation, or harvest private messages.",
  },
  {
    title: "Privacy violations & doxxing",
    detail:
      "Piecing together or publishing personal addresses, schedules, IDs, or private contact details.",
  },
  {
    title: "Non-consensual intimate image sharing",
    detail:
      "Sharing, threatening to share, or exploiting private images without explicit consent.",
  },
  {
    title: "Threats & digital intimidation",
    detail:
      "Using urgent pressure, extortion, or alarming messages to coerce silence or compliance.",
  },
  {
    title: "Unauthorized account access",
    detail:
      "Exploiting reused passwords, leaked recovery emails, or shared devices to enter private accounts.",
  },
  {
    title: "Monitoring digital activity",
    detail:
      "Demanding passwords, tracking location tags, or surveilling someone's friends and posts.",
  },
] as const;

const PRODUCT_CAPABILITIES = [
  {
    icon: Compass,
    title: "Explore realistic scenarios",
    desc: "Navigate fictional social feeds, comment threads, profiles, and direct messages modeled after real digital risks.",
  },
  {
    icon: Eye,
    title: "Identify suspicious behavior",
    desc: "Spot lookalike handles, urgency tactics, overexposed location metadata, and escalating boundary violations.",
  },
  {
    icon: Search,
    title: "Investigate digital evidence",
    desc: "Log red flags directly into an investigation locker to separate verifiable clues from background noise.",
  },
  {
    icon: Puzzle,
    title: "Solve educational puzzles",
    desc: "Test your judgment through evidence-gated multiple-choice and analysis challenges with guided hints.",
  },
  {
    icon: Lock,
    title: "Understand privacy & boundaries",
    desc: "Connect each clue to practical account security checks, safe documentation, and assertive boundary strategies.",
  },
  {
    icon: Award,
    title: "Review lessons learned",
    desc: "Finish each case with clear takeaways, earned milestones, and unlocked next-level investigations.",
  },
] as const;

const MISSION_VISUAL_META: Record<
  string,
  {
    num: string;
    image: string;
    imageAlt: string;
    pillClass: string;
    cardClass: string;
    topic: string;
  }
> = {
  "mission-01": {
    num: "Mission 01",
    image: "/images/landing/mission-01.jpg",
    imageAlt:
      "Minimalist illustration comparing an authentic plum profile card against a lookalike ghost profile",
    pillClass: "bg-[#F3CCDE] text-[#5B3765]",
    cardClass: "border-[#D6A8C4] bg-white",
    topic: "Impersonation & Fake Accounts",
  },
  "mission-02": {
    num: "Mission 02",
    image: "/images/landing/mission-02.jpg",
    imageAlt:
      "Editorial illustration of frosted glass privacy panels sealing a padlock around message and location icons",
    pillClass: "bg-[#F7EDF3] text-[#5B3765]",
    cardClass: "border-[#EADCE7] bg-white",
    topic: "Privacy Risks & Oversharing",
  },
  "mission-03": {
    num: "Mission 03",
    image: "/images/landing/mission-03.jpg",
    imageAlt:
      "Minimalist editorial illustration showing a deep plum protective arc and shield keeping chaotic waves outside",
    pillClass: "bg-[#5B3765] text-white",
    cardClass: "border-[#5B3765]/30 bg-[#FBF7FA]",
    topic: "Boundaries & Harassment Response",
  },
};

const JOURNEY_STEPS = [
  { step: "01", title: "Discover", desc: "Understand how online harm appears." },
  {
    step: "02",
    title: "Register or Guest",
    desc: "Create a free account or preview locally.",
  },
  {
    step: "03",
    title: "Choose a Mission",
    desc: "Start with Mission 01 or browse the library.",
  },
  {
    step: "04",
    title: "Read the Briefing",
    desc: "Review goals and context before entering.",
  },
  {
    step: "05",
    title: "Investigate",
    desc: "Examine profiles, posts, and messages for clues.",
  },
  {
    step: "06",
    title: "Solve Puzzles",
    desc: "Verify what happened with evidence-backed answers.",
  },
  {
    step: "07",
    title: "See Results",
    desc: "Review scores, clues, and safety takeaways.",
  },
  {
    step: "08",
    title: "Continue Learning",
    desc: "Unlock deeper privacy and boundary cases.",
  },
] as const;

const AUDIENCES = [
  {
    icon: UserCheck,
    title: "Students & young adults",
    desc: "Navigating campus feeds, group chats, event passes, and public social accounts for the first time.",
  },
  {
    icon: ShieldCheck,
    title: "Everyday digital users",
    desc: "Anyone wanting practical confidence to spot impersonation, tighten privacy settings, and set clear limits.",
  },
  {
    icon: BookOpen,
    title: "Educators & workshop facilitators",
    desc: "Guiding classroom or community conversations on technology-facilitated abuse without graphic content.",
  },
  {
    icon: Users,
    title: "Friends, peers & allies",
    desc: "Learning to recognize warning signs early and support others calmly with practical documentation steps.",
  },
] as const;

export default function HomePage() {
  const missions = getAllMissions();

  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />

      <main className="flex-1">
        {/* Section A — Hero */}
        <section className="border-b border-[#EADCE7] bg-white">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 sm:px-6 lg:grid-cols-12 lg:items-center lg:py-20">
            <div className="space-y-6 lg:col-span-6">
              <div className="inline-flex items-center gap-2 rounded-full border border-[#EADCE7] bg-[#F7EDF3] px-3.5 py-1.5 text-xs font-semibold text-[#5B3765]">
                <Shield className="h-3.5 w-3.5 text-[#9E6899]" />
                Interactive Digital Safety Education
              </div>

              <h1 className="text-3xl font-bold leading-[1.14] tracking-tight text-[#38263D] sm:text-4xl lg:text-[2.75rem]">
                Your digital safety matters.{" "}
                <span className="text-[#5B3765]">
                  Learn to recognize what isn&apos;t okay.
                </span>
              </h1>

              <p className="max-w-xl text-base leading-relaxed text-[#817382] sm:text-lg">
                Not Okay is an interactive learning experience that helps you
                recognize digital abuse, understand online risks, and build safer
                digital habits through realistic scenarios and missions.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <Link
                  href="#missions"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-6 py-3 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#9E6899]"
                >
                  Explore the missions
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="#about"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-white px-5 py-3 text-sm font-semibold text-[#5B3765] transition-colors hover:bg-[#F7EDF3]"
                >
                  <BookOpen className="h-4 w-4 text-[#9E6899]" />
                  Start learning
                </Link>
              </div>

              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-[#EADCE7] pt-5 text-xs text-[#817382]">
                <GuestEntryButton
                  label="Try Mission 01 as Guest (no signup needed)"
                  className="inline-flex items-center gap-1.5 font-semibold text-[#5B3765] underline decoration-[#BA88AE] underline-offset-4 transition-colors hover:text-[#9E6899]"
                />
                <span>
                  Create a free account to save progress &amp; unlock Missions
                  02–03.
                </span>
              </div>
            </div>

            {/* Editorial Visual Frame */}
            <div className="lg:col-span-6">
              <div className="relative overflow-hidden rounded-3xl border border-[#EADCE7] bg-[#F7EDF3] p-3 shadow-sm">
                <div className="overflow-hidden rounded-2xl bg-white">
                  <Image
                    src="/images/landing/hero-safety.jpg"
                    alt="A calm young woman reviewing digital safety notes on her laptop beside a subtle protective shield illustration"
                    width={1200}
                    height={900}
                    priority
                    className="h-auto w-full object-cover"
                  />
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <div className="rounded-2xl border border-[#EADCE7] bg-white px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#9E6899]">
                      Safe Practice Sandbox
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#38263D]">
                      3 fictional missions modeling real online warning signs
                    </p>
                  </div>
                  <div className="rounded-2xl border border-[#EADCE7] bg-white px-4 py-3">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#9E6899]">
                      Respectful Learning
                    </p>
                    <p className="mt-0.5 text-xs font-medium text-[#38263D]">
                      Non-graphic scenarios designed for clarity &amp; agency
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section B — What is gender-based violence? */}
        <section id="about" className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="space-y-4 lg:col-span-5 lg:sticky lg:top-24">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                Understanding the Foundation
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-[#5B3765] sm:text-3xl">
                What is gender-based violence?
              </h2>
              <p className="text-sm leading-relaxed text-[#38263D]/90 sm:text-base">
                Gender-based violence refers to harmful acts directed at someone
                because of their gender or expectations tied to gender. While
                often thought of only as physical harm, it encompasses subtle
                and overt patterns of control, intimidation, and abuse — both
                offline and online.
              </p>
              <div className="rounded-2xl border border-[#EADCE7] bg-white p-4 text-xs leading-relaxed text-[#817382]">
                Recognizing these patterns helps individuals, peers, and
                communities identify harm early without stigma or self-blame.
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-7">
              {GBV_FORMS.map((item, idx) => (
                <article
                  key={item.title}
                  className={`rounded-2xl border border-[#EADCE7] bg-white p-5 shadow-xs ${
                    idx === GBV_FORMS.length - 1 ? "sm:col-span-2" : ""
                  }`}
                >
                  <span className="inline-block rounded-full bg-[#F7EDF3] px-2.5 py-0.5 text-[11px] font-bold text-[#9E6899]">
                    0{idx + 1}
                  </span>
                  <h3 className="mt-2.5 text-base font-bold text-[#38263D]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-[#817382]">
                    {item.description}
                  </p>
                </article>
              ))}
            </div>
          </div>
        </section>

        {/* Section C — Technology-facilitated gender-based violence */}
        <section className="bg-[#38263D] py-16 text-white lg:py-20">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-3xl space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold text-[#F3CCDE]">
                <ShieldAlert className="h-3.5 w-3.5" />
                Digital Harm Is Real Harm
              </div>
              <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Technology-facilitated gender-based violence
              </h2>
              <p className="text-sm leading-relaxed text-[#EADCE7] sm:text-base">
                Phones, social networks, messaging apps, and account systems can
                be misused to intimidate, impersonate, track, or silence people.
                Even when harm takes place behind a screen, its impact on
                safety, reputation, and mental wellbeing is serious.
              </p>
            </div>

            <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {TFGBV_EXAMPLES.map((example) => (
                <div
                  key={example.title}
                  className="rounded-2xl border border-white/12 bg-white/6 p-5"
                >
                  <h3 className="text-sm font-bold text-[#F3CCDE]">
                    {example.title}
                  </h3>
                  <p className="mt-2 text-xs leading-relaxed text-[#EADCE7]/90">
                    {example.detail}
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-8 flex items-start gap-3 rounded-2xl border border-[#BA88AE]/40 bg-[#5B3765]/70 p-5 text-sm text-[#FBF7FA]">
              <HeartHandshake className="mt-0.5 h-5 w-5 shrink-0 text-[#F3CCDE]" />
              <p className="leading-relaxed">
                <strong>Important reminder:</strong> Technology-facilitated
                abuse is never the target&apos;s fault. Recognizing warning signs
                and building digital boundaries is about strengthening options
                and safety — never placing blame on those targeted.
              </p>
            </div>
          </div>
        </section>

        {/* Section D — Why Not Okay exists */}
        <section className="border-b border-[#EADCE7] bg-white py-16 lg:py-20">
          <div className="mx-auto grid max-w-6xl gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-6">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                Why This Platform Exists
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-[#5B3765] sm:text-3xl">
                Real-world warning signs rarely announce themselves clearly.
              </h2>
              <p className="text-sm leading-relaxed text-[#38263D]/90 sm:text-base">
                Most digital safety advice arrives as long, abstract checklists
                after something has already gone wrong. In daily life, risks
                show up inside ordinary feeds, urgent direct messages, casual
                campus posts, and seemingly harmless follow requests.
              </p>
              <p className="text-sm leading-relaxed text-[#817382]">
                Not Okay gives learners a calm, risk-free environment to slow
                down, compare details, notice red flags before reacting, and
                practice protective habits that carry into real online spaces.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:col-span-6">
              <div className="rounded-3xl border border-[#EADCE7] bg-[#FBF7FA] p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                  Before Escalation
                </p>
                <h3 className="mt-2 text-base font-bold text-[#5B3765]">
                  Recognize patterns early
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                  Train your eye on mismatched handles, rushed urgency cues, and
                  layered data exposure in context.
                </p>
              </div>
              <div className="rounded-3xl border border-[#EADCE7] bg-[#F7EDF3] p-6">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                  Informed Action
                </p>
                <h3 className="mt-2 text-base font-bold text-[#5B3765]">
                  Respond with clarity
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                  Practice preserving timestamped evidence, tightening privacy
                  controls, and rejecting manipulative pressure.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section E — What is Not Okay? (with faithful UI preview) */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="space-y-6 lg:col-span-6">
              <div className="space-y-3">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                  Inside the Platform
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-[#5B3765] sm:text-3xl">
                  What is Not Okay?
                </h2>
                <p className="text-sm leading-relaxed text-[#817382] sm:text-base">
                  Not Okay pairs guided digital safety education with an
                  interactive simulated social feed so you learn by doing rather
                  than memorizing rules.
                </p>
              </div>

              <div className="grid gap-3.5 sm:grid-cols-2">
                {PRODUCT_CAPABILITIES.map((cap) => {
                  const Icon = cap.icon;
                  return (
                    <div
                      key={cap.title}
                      className="rounded-2xl border border-[#EADCE7] bg-white p-4 shadow-xs"
                    >
                      <Icon className="h-4.5 w-4.5 text-[#5B3765]" />
                      <h3 className="mt-2 text-xs font-bold text-[#38263D]">
                        {cap.title}
                      </h3>
                      <p className="mt-1 text-xs leading-relaxed text-[#817382]">
                        {cap.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Faithful Preview of the Real Simulation Workspace */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-[#D6A8C4] bg-[#38263D] p-5 text-white shadow-lg sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-4">
                  <div className="flex items-center gap-2">
                    <Radar className="h-4 w-4 text-[#F3CCDE]" />
                    <span className="text-xs font-semibold uppercase tracking-wider text-[#F3CCDE]">
                      Simulation Workspace Preview
                    </span>
                  </div>
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[11px] font-medium text-[#EADCE7]">
                    Mission 01: The Hidden Identity
                  </span>
                </div>

                <div className="mt-4 space-y-3">
                  <div className="rounded-2xl border border-white/15 bg-white/8 p-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-white">
                        Simulated Profile &amp; Post Feed
                      </span>
                      <span className="rounded-md bg-[#F3CCDE]/20 px-2 py-0.5 text-[10px] font-semibold text-[#F3CCDE]">
                        Inspectable
                      </span>
                    </div>
                    <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
                      <div className="rounded-xl border border-white/10 bg-black/20 p-3 text-xs">
                        <p className="font-semibold text-[#F3CCDE]">
                          @lina.hartwell
                        </p>
                        <p className="mt-1 text-[11px] text-[#EADCE7]/85">
                          Established campus history &middot; consistent circle
                        </p>
                      </div>
                      <div className="rounded-xl border border-[#F3CCDE]/40 bg-[#5B3765]/70 p-3 text-xs">
                        <p className="font-semibold text-white">
                          @lina.hartwe1l
                        </p>
                        <p className="mt-1 text-[11px] text-[#F3CCDE]">
                          Homoglyph &ldquo;1&rdquo; handle + urgent link DMs
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-white/15 bg-white/8 p-4 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">
                        Evidence Locker &rarr; Verification Puzzles &rarr;
                        Results
                      </span>
                      <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[#EADCE7]/90">
                      Collect clues inside the simulated feed, unlock puzzle
                      verification (registered accounts), and review clear safety
                      takeaways.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Section F — Meet the three missions */}
        <section
          id="missions"
          className="border-y border-[#EADCE7] bg-white py-16 lg:py-20"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-2xl space-y-2">
                <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                  Curriculum Cases
                </p>
                <h2 className="text-2xl font-bold tracking-tight text-[#5B3765] sm:text-3xl">
                  Meet the three missions
                </h2>
                <p className="text-sm text-[#817382] sm:text-base">
                  Progress sequentially through three realistic digital safety
                  scenarios. Preview Mission 01 anytime, or register to unlock
                  the full curriculum.
                </p>
              </div>
              <Link
                href="/cases"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#5B3765] hover:text-[#9E6899]"
              >
                Open full Case Library
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <div className="mt-10 grid gap-6 lg:grid-cols-3">
              {missions.map((mission) => {
                const meta = MISSION_VISUAL_META[mission.id] ?? {
                  num: mission.id,
                  image: "/images/landing/mission-01.jpg",
                  imageAlt: mission.title,
                  pillClass: "bg-[#F7EDF3] text-[#5B3765]",
                  cardClass: "border-[#EADCE7] bg-white",
                  topic: "Digital Safety",
                };
                const isGuestAvailable = mission.id === "mission-01";

                return (
                  <article
                    key={mission.id}
                    className={`flex flex-col justify-between overflow-hidden rounded-3xl border shadow-xs transition-shadow hover:shadow-md ${meta.cardClass}`}
                  >
                    <div>
                      <div className="aspect-[16/9] w-full overflow-hidden border-b border-[#EADCE7] bg-[#FBF7FA]">
                        <Image
                          src={meta.image}
                          alt={meta.imageAlt}
                          width={800}
                          height={450}
                          className="h-full w-full object-cover"
                        />
                      </div>

                      <div className="p-6">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className={`rounded-full px-3 py-1 text-xs font-bold uppercase tracking-wider ${meta.pillClass}`}
                          >
                            {meta.num}
                          </span>
                          <DifficultyBadge difficulty={mission.difficulty} />
                        </div>

                        <h3 className="mt-3 text-xl font-bold text-[#5B3765]">
                          {mission.title}
                        </h3>
                        <p className="mt-1 text-xs font-semibold text-[#9E6899]">
                          {meta.topic} &middot; {mission.estimatedDuration}
                        </p>

                        <p className="mt-3 text-sm leading-relaxed text-[#817382]">
                          {mission.description}
                        </p>

                        <div className="mt-4 rounded-2xl border border-[#EADCE7] bg-[#FBF7FA] p-3.5 text-xs">
                          <span className="block font-bold text-[#5B3765]">
                            What you will understand
                          </span>
                          <p className="mt-1 leading-relaxed text-[#38263D]">
                            {mission.educationalObjective}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="border-t border-[#EADCE7] px-6 py-4">
                      {isGuestAvailable ? (
                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/play/${mission.id}`}
                            className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#5B3765] px-4 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[#9E6899]"
                          >
                            Explore {meta.num}
                            <ArrowRight className="h-3.5 w-3.5" />
                          </Link>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#817382]">
                            <Lock className="h-3.5 w-3.5 text-[#9E6899]" />
                            Unlocks with account progress
                          </span>
                          <Link
                            href="/cases"
                            className="text-xs font-semibold text-[#5B3765] hover:text-[#9E6899]"
                          >
                            Details &rarr;
                          </Link>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section G — How it works */}
        <section
          id="how-it-works"
          className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20"
        >
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
              Step-by-Step Flow
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-[#5B3765] sm:text-3xl">
              How Not Okay works
            </h2>
            <p className="text-sm text-[#817382] sm:text-base">
              Follow a clear, structured path from your first visit to
              verified safety skills.
            </p>
          </div>

          <ol className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {JOURNEY_STEPS.map((item) => (
              <li
                key={item.step}
                className="rounded-2xl border border-[#EADCE7] bg-white p-5 shadow-xs"
              >
                <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-[#F3CCDE] text-xs font-bold text-[#5B3765]">
                  {item.step}
                </span>
                <h3 className="mt-3 text-sm font-bold text-[#38263D]">
                  {item.title}
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#817382]">
                  {item.desc}
                </p>
              </li>
            ))}
          </ol>
        </section>

        {/* Section H — Who can use Not Okay? */}
        <section className="border-t border-[#EADCE7] bg-[#F7EDF3] py-16">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-bold uppercase tracking-wider text-[#9E6899]">
                Inclusive Learning
              </p>
              <h2 className="text-2xl font-bold tracking-tight text-[#5B3765] sm:text-3xl">
                Who can use Not Okay?
              </h2>
              <p className="text-sm text-[#38263D]/85 sm:text-base">
                Built to be welcoming, clear, and practical — no technical
                cybersecurity background needed.
              </p>
            </div>

            <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {AUDIENCES.map((aud) => {
                const Icon = aud.icon;
                return (
                  <div
                    key={aud.title}
                    className="rounded-2xl border border-[#EADCE7] bg-white p-5 shadow-xs"
                  >
                    <span className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-[#F3CCDE]/80 text-[#5B3765]">
                      <Icon className="h-4.5 w-4.5" />
                    </span>
                    <h3 className="mt-3 text-sm font-bold text-[#5B3765]">
                      {aud.title}
                    </h3>
                    <p className="mt-1.5 text-xs leading-relaxed text-[#817382]">
                      {aud.desc}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Section I — Closing CTA */}
        <section className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:py-20">
          <div className="rounded-3xl bg-[#5B3765] px-6 py-12 text-center text-white shadow-md sm:px-12">
            <div className="mx-auto inline-flex items-center gap-2 rounded-full bg-white/15 px-3.5 py-1 text-xs font-semibold text-[#F3CCDE]">
              <Sparkles className="h-3.5 w-3.5" />
              Ready to Start Learning?
            </div>
            <h2 className="mt-4 text-2xl font-bold tracking-tight sm:text-3xl">
              Build practical digital safety habits today.
            </h2>
            <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-[#F3CCDE]/90 sm:text-base">
              Create a free investigator account to save evidence, verify
              puzzles, and unlock all three cases — or preview Mission 01 right
              now as a guest.
            </p>

            <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/register"
                className="inline-flex items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#5B3765] shadow-xs transition-colors hover:bg-[#F3CCDE]"
              >
                Create an account
                <ArrowRight className="h-4 w-4" />
              </Link>
              <GuestEntryButton
                label="Continue as a guest"
                className="inline-flex items-center gap-2 rounded-xl border border-[#F3CCDE]/40 bg-white/10 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-white/20 disabled:opacity-60"
              />
              <Link
                href="/cases"
                className="inline-flex items-center gap-2 rounded-xl border border-white/25 px-5 py-3 text-sm font-semibold text-[#F3CCDE] transition-colors hover:bg-white/10"
              >
                Explore missions
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
