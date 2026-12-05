import Link from "next/link";
import { Shield } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[#63476A]/45 bg-[#160F1D]/95 text-[#B7A6B8]">
      <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#D6A8C4]/40 bg-[#2D1D35] text-[#F3CCDE]">
                <Shield className="h-3.5 w-3.5" />
              </span>
              <div>
                <span className="block font-mono text-xs font-bold tracking-[0.2em] text-[#FBF7FA]">
                  NOT OKAY
                </span>
                <span className="block font-mono text-[10px] uppercase tracking-[0.16em] text-[#9E6899]">
                  Digital Safety Academy
                </span>
              </div>
            </div>
            <p className="max-w-md text-xs leading-relaxed text-[#B7A6B8]/85">
              Interactive cyber-safety investigations designed to build practical
              recognition of impersonation, privacy risk, and digital
              harassment.
            </p>
          </div>

          <nav
            aria-label="Footer navigation"
            className="flex flex-wrap gap-x-6 gap-y-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#D6A8C4]"
          >
            <Link
              href="/cases"
              className="transition-colors hover:text-[#F3CCDE]"
            >
              Missions
            </Link>
            <Link
              href="/login"
              className="transition-colors hover:text-[#F3CCDE]"
            >
              Login
            </Link>
            <Link
              href="/register"
              className="transition-colors hover:text-[#F3CCDE]"
            >
              Sign Up
            </Link>
          </nav>
        </div>

        <div className="mt-6 border-t border-[#63476A]/35 pt-4 font-mono text-[10px] uppercase tracking-[0.12em] text-[#817382]">
          All profiles, posts, and messages inside Not Okay missions are
          fictional training simulations created strictly for educational use.
        </div>
      </div>
    </footer>
  );
}
