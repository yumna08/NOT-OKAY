"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Shield, User, X } from "lucide-react";
import { ExitGuestButton } from "@/components/auth/ExitGuestButton";
import { LogoutButton } from "@/components/auth/LogoutButton";

export interface NavbarPlayerSummary {
  displayName: string;
  email: string | null;
  isGuest: boolean;
}

export function SiteNavbarClient({
  player,
  localGuestPreview = false,
}: {
  player: NavbarPlayerSummary | null;
  localGuestPreview?: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks = [{ href: "/cases", label: "Missions" }];

  return (
    <header className="sticky top-0 z-40 border-b border-[#63476A]/65 bg-[#160F1D]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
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
            {navLinks.map((item) => {
              const active =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === "/cases" && pathname.startsWith("/play/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={`rounded-md px-3 py-1 font-mono text-[11px] uppercase tracking-[0.14em] transition-colors ${
                    active
                      ? "border border-[#9E6899]/40 bg-[#2D1D35] text-[#F3CCDE]"
                      : "text-[#B7A6B8] hover:bg-[#211629] hover:text-[#FBF7FA]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </div>

        <div className="hidden items-center gap-2.5 md:flex">
          {player ? (
            <>
              <div className="inline-flex items-center gap-2 rounded-lg border border-[#63476A] bg-[#211629] px-3 py-1.5 text-xs font-medium text-[#FBF7FA]">
                <span className="flex h-5 w-5 items-center justify-center rounded bg-[#5B3765] font-mono text-[10px] font-bold text-[#F3CCDE]">
                  {player.isGuest ? (
                    <User className="h-3 w-3" />
                  ) : (
                    (
                      player.displayName?.trim() ||
                      player.email?.trim() ||
                      "P"
                    )
                      .charAt(0)
                      .toUpperCase()
                  )}
                </span>
                <span className="max-w-[140px] truncate">
                  {player.isGuest
                    ? "Guest Explorer"
                    : player.displayName || player.email || "Investigator"}
                </span>
              </div>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#211629] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#BA88AE] hover:bg-[#2D1D35] disabled:opacity-60" />
            </>
          ) : localGuestPreview ? (
            <>
              <ExitGuestButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#211629] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#B7A6B8] hover:border-[#BA88AE] hover:text-[#FBF7FA]" />
              <Link
                href="/register"
                className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] transition-opacity hover:opacity-95"
              >
                Sign Up
              </Link>
            </>
          ) : (
            <>
              <Link
                href="/login"
                className={`rounded-lg border px-3.5 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] transition-colors ${
                  pathname === "/login"
                    ? "border-[#D6A8C4] bg-[#2D1D35] text-[#F3CCDE]"
                    : "border-[#63476A] bg-[#211629] text-[#FBF7FA] hover:border-[#BA88AE]"
                }`}
              >
                Login
              </Link>
              <Link
                href="/register"
                className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-3.5 py-1.5 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA] transition-opacity hover:opacity-95"
              >
                Sign Up
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center rounded-lg border border-[#63476A] bg-[#211629] p-2 text-[#F3CCDE] hover:border-[#BA88AE] md:hidden"
        >
          {mobileOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#63476A]/65 bg-[#160F1D] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1.5">
            {navLinks.map((item) => {
              const active =
                pathname === item.href ||
                pathname.startsWith(`${item.href}/`) ||
                (item.href === "/cases" && pathname.startsWith("/play/"));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3.5 py-2 font-mono text-xs uppercase tracking-[0.14em] ${
                    active
                      ? "border border-[#9E6899]/50 bg-[#2D1D35] text-[#F3CCDE]"
                      : "text-[#B7A6B8] hover:bg-[#211629] hover:text-[#FBF7FA]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#63476A]/45 pt-4">
            {player ? (
              <div className="flex items-center justify-between gap-2">
                <span className="truncate text-xs font-medium text-[#F3CCDE]">
                  {player.isGuest
                    ? "Guest Explorer"
                    : player.displayName || player.email || "Investigator"}
                </span>
                <LogoutButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#211629] px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.12em] text-[#F3CCDE]" />
              </div>
            ) : localGuestPreview ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ExitGuestButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#211629] px-3 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#B7A6B8]" />
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
                >
                  Sign Up
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-[#63476A] bg-[#211629] px-3 py-2 text-center font-mono text-[11px] uppercase tracking-[0.12em] text-[#FBF7FA]"
                >
                  Login
                </Link>
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-3 py-2 text-center font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
