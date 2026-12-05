import Link from "next/link";
import { ArrowLeft, Compass, ShieldAlert } from "lucide-react";
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";

export default function NotFoundPage() {
  return (
    <CyberPageShell>
      <SiteHeader />

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="relative w-full max-w-lg rounded-2xl border border-[#63476A]/75 bg-[#211629]/95 p-8 text-center shadow-[0_0_40px_rgba(91,55,101,0.22)] sm:p-10">
          <CornerBrackets />
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-xl border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE]">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <p className="mt-4 font-mono text-[11px] font-semibold uppercase tracking-[0.22em] text-[#BA88AE]">
            404 // Route Not Found
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#FBF7FA]">
            Signal Lost on This Route
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#B7A6B8]">
            The path you entered does not exist or may have moved. Return home
            or jump back into the Not Okay mission library.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#FBF7FA] transition-opacity hover:opacity-95"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <Link
              href="/cases"
              className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#160F1D] px-5 py-2.5 font-mono text-xs font-semibold uppercase tracking-[0.14em] text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35]"
            >
              <Compass className="h-4 w-4" />
              Explore Missions
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </CyberPageShell>
  );
}
