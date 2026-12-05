"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  LogIn,
  LogOut,
  Menu,
  Shield,
  ShieldCheck,
  UserPlus,
  X,
} from "lucide-react";

export interface MissionNavPlayer {
  displayName: string;
  email: string | null;
  role: "player" | "admin";
  isGuest: boolean;
  totalScore: number;
}

function getInitials(player: MissionNavPlayer | null): string {
  if (!player) return "?";
  const source = player.displayName?.trim() || player.email?.trim() || "G";
  return source.charAt(0).toUpperCase();
}

export function MissionTopNav({ player }: { player: MissionNavPlayer | null }) {
  const router = useRouter();
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDropdownOpen(false);
        setMobileOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("keydown", handleEscape);
    };
  }, []);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } finally {
      setDropdownOpen(false);
      setMobileOpen(false);
      setSigningOut(false);
      router.push("/");
      router.refresh();
    }
  };

  const displayLabel = player
    ? player.isGuest
      ? "Guest Explorer"
      : player.displayName || player.email || "Investigator"
    : "Visitor";

  return (
    <header className="sticky top-0 z-40 border-b border-[#63476A]/65 bg-[#160F1D]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand Logo */}
        <div className="flex items-center gap-6">
          <Link
            href="/"
            className="group flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
          >
            <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE] shadow-[0_0_16px_rgba(214,168,196,0.18)] transition-colors group-hover:border-[#F3CCDE]">
              <Shield className="h-4 w-4" />
            </span>
            <span className="font-mono text-sm font-bold tracking-[0.22em] text-[#FBF7FA]">
              NOT OKAY
            </span>
          </Link>

          <nav
            aria-label="Primary navigation"
            className="hidden items-center gap-1 md:flex"
          >
            <Link
              href="/cases"
              aria-current="page"
              className="rounded-md border border-[#9E6899]/40 bg-[#2D1D35] px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] text-[#F3CCDE]"
            >
              Missions
            </Link>
          </nav>
        </div>

        {/* Right Profile Control + Mobile Menu Trigger */}
        <div className="flex items-center gap-2">
          <div ref={menuRef} className="relative">
            <button
              type="button"
              onClick={() => setDropdownOpen((open) => !open)}
              aria-expanded={dropdownOpen}
              aria-haspopup="menu"
              aria-label="Open player profile menu"
              className="flex items-center gap-2.5 rounded-lg border border-[#63476A] bg-[#211629] py-1 pl-1.5 pr-2.5 text-left transition-colors hover:border-[#BA88AE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F3CCDE]"
            >
              <span className="flex h-7 w-7 items-center justify-center rounded-md border border-[#D6A8C4]/40 bg-[#5B3765] font-mono text-xs font-bold text-[#F3CCDE]">
                {getInitials(player)}
              </span>
              <span className="hidden max-w-[132px] truncate text-xs font-medium text-[#FBF7FA] sm:block">
                {displayLabel}
              </span>
              <ChevronDown
                className={`h-3.5 w-3.5 text-[#B7A6B8] transition-transform ${
                  dropdownOpen ? "rotate-180" : ""
                }`}
              />
            </button>

            {dropdownOpen && (
              <div
                role="menu"
                className="absolute right-0 mt-2 w-60 rounded-xl border border-[#63476A] bg-[#211629] p-2 shadow-[0_18px_40px_rgba(8,4,12,0.75)]"
              >
                <div className="border-b border-[#63476A]/60 px-2.5 py-2">
                  <p className="truncate text-xs font-semibold text-[#FBF7FA]">
                    {displayLabel}
                  </p>
                  <p className="mt-0.5 truncate font-mono text-[10px] uppercase tracking-wider text-[#B7A6B8]">
                    {player
                      ? player.isGuest
                        ? "Guest Session · Mission 01"
                        : `${player.role.toUpperCase()} · ${player.totalScore} PTS`
                      : "Unauthenticated Visitor"}
                  </p>
                </div>

                <div className="mt-1.5 space-y-1">
                  {player ? (
                    <>
                      {player.role === "admin" && !player.isGuest && (
                        <Link
                          href="/admin"
                          role="menuitem"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#F3CCDE] transition-colors hover:bg-[#2D1D35]"
                        >
                          <ShieldCheck className="h-3.5 w-3.5 text-[#D6A8C4]" />
                          <span>Admin Console</span>
                        </Link>
                      )}
                      {player.isGuest && (
                        <Link
                          href="/register"
                          role="menuitem"
                          onClick={() => setDropdownOpen(false)}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#F3CCDE] transition-colors hover:bg-[#2D1D35]"
                        >
                          <UserPlus className="h-3.5 w-3.5 text-[#D6A8C4]" />
                          <span>Create Player Account</span>
                        </Link>
                      )}
                      <button
                        type="button"
                        role="menuitem"
                        disabled={signingOut}
                        onClick={() => void handleLogout()}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-xs text-[#D6A8C4] transition-colors hover:bg-[#2D1D35] hover:text-[#FBF7FA] disabled:opacity-60"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>{signingOut ? "Signing Out..." : "Sign Out"}</span>
                      </button>
                    </>
                  ) : (
                    <>
                      <Link
                        href="/login?next=/cases"
                        role="menuitem"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#FBF7FA] transition-colors hover:bg-[#2D1D35]"
                      >
                        <LogIn className="h-3.5 w-3.5 text-[#D6A8C4]" />
                        <span>Sign In</span>
                      </Link>
                      <Link
                        href="/register"
                        role="menuitem"
                        onClick={() => setDropdownOpen(false)}
                        className="flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs text-[#F3CCDE] transition-colors hover:bg-[#2D1D35]"
                      >
                        <UserPlus className="h-3.5 w-3.5 text-[#D6A8C4]" />
                        <span>Create Account</span>
                      </Link>
                    </>
                  )}
                </div>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen((open) => !open)}
            aria-expanded={mobileOpen}
            aria-label="Toggle navigation menu"
            className="inline-flex items-center justify-center rounded-lg border border-[#63476A] bg-[#211629] p-1.5 text-[#FBF7FA] hover:border-[#BA88AE] md:hidden"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" />
            ) : (
              <Menu className="h-4 w-4" />
            )}
          </button>
        </div>
      </div>

      {/* Responsive Mobile Navigation */}
      {mobileOpen && (
        <nav
          aria-label="Mobile navigation"
          className="border-t border-[#63476A]/60 bg-[#211629] px-4 py-3 md:hidden"
        >
          <div className="flex flex-col gap-1.5">
            <Link
              href="/cases"
              onClick={() => setMobileOpen(false)}
              className="rounded-lg border border-[#9E6899]/40 bg-[#2D1D35] px-3 py-2 font-mono text-xs uppercase tracking-[0.14em] text-[#F3CCDE]"
            >
              Missions
            </Link>
          </div>
        </nav>
      )}
    </header>
  );
}
