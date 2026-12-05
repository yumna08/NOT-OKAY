import Link from "next/link";
import { Shield } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[#EADCE7] bg-[#F7EDF3] text-[#38263D]">
      <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#5B3765] text-white">
                <Shield className="h-4 w-4" />
              </span>
              <div>
                <span className="block text-sm font-bold tracking-tight text-[#5B3765]">
                  Not Okay
                </span>
                <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#9E6899]">
                  Digital Safety Academy
                </span>
              </div>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#817382]">
              An interactive educational platform focused on helping people
              understand gender-based digital harm, recognize online risks early,
              and build safer digital habits through realistic missions.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="grid grid-cols-2 gap-x-8 gap-y-2.5 text-xs font-medium text-[#5B3765] sm:grid-cols-3"
          >
            <Link href="/" className="transition-colors hover:text-[#9E6899]">
              Home
            </Link>
            <Link
              href="/#about"
              className="transition-colors hover:text-[#9E6899]"
            >
              About
            </Link>
            <Link
              href="/cases"
              className="transition-colors hover:text-[#9E6899]"
            >
              Missions
            </Link>
            <Link
              href="/resources"
              className="transition-colors hover:text-[#9E6899]"
            >
              Learning Resources
            </Link>
            <Link
              href="/login"
              className="transition-colors hover:text-[#9E6899]"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="transition-colors hover:text-[#9E6899]"
            >
              Registration
            </Link>
          </nav>
        </div>

        <div className="mt-8 border-t border-[#EADCE7] pt-5 text-[11px] text-[#817382]">
          All profiles, posts, and messages inside Not Okay missions are
          fictional training simulations created strictly for educational use.
        </div>
      </div>
    </footer>
  );
}
