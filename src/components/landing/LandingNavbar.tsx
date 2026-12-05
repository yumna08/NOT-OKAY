import Link from "next/link";
import { BrandShieldLogo } from "./BrandShieldLogo";

export function LandingNavbar() {
  return (
    <header className="sticky top-0 z-50 border-b border-[#63476A]/65 bg-[#160F1D]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Link
          href="/"
          className="group inline-flex shrink-0 items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#F3CCDE]"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#D6A8C4]/40 bg-[#2D1D35] shadow-[0_0_16px_rgba(214,168,196,0.16)] motion-safe:transition-transform motion-safe:duration-200 group-hover:scale-105">
            <BrandShieldLogo className="h-5 w-5" />
          </span>
          <span className="font-mono text-sm font-bold tracking-[0.2em] text-[#FBF7FA] sm:text-base">
            NOT OKAY
          </span>
        </Link>

        <nav
          aria-label="Account navigation"
          className="flex shrink-0 items-center gap-2 sm:gap-3"
        >
          <Link
            href="/login"
            className="inline-flex items-center justify-center rounded-lg border border-[#63476A] bg-[#211629] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#F3CCDE] motion-safe:transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] sm:px-4 sm:py-2 sm:text-xs"
          >
            Login
          </Link>
          <Link
            href="/register"
            className="inline-flex items-center justify-center rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.14em] text-[#FBF7FA] shadow-[0_0_16px_rgba(158,104,153,0.28)] motion-safe:transition-opacity hover:opacity-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE] sm:px-5 sm:py-2 sm:text-xs"
          >
            Sign Up
          </Link>
        </nav>
      </div>
    </header>
  );
}
