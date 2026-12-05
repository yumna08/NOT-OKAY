"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Eye, Menu, Shield, User, X } from "lucide-react";
import { ExitGuestButton } from "@/components/auth/ExitGuestButton";
import { GuestEntryButton } from "@/components/auth/GuestEntryButton";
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

  const navLinks = player
    ? [
        { href: "/cases", label: "Missions" },
        { href: "/resources", label: "Resources" },
        {
          href: player.isGuest ? "/guest" : "/dashboard",
          label: player.isGuest ? "Guest Workspace" : "Dashboard",
        },
      ]
    : localGuestPreview
      ? [
          { href: "/cases", label: "Missions" },
          { href: "/resources", label: "Resources" },
          { href: "/guest", label: "Guest Workspace" },
        ]
      : [
          { href: "/#about", label: "About" },
          { href: "/cases", label: "Missions" },
          { href: "/resources", label: "Resources" },
        ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#EADCE7] bg-[#FFFFFF]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#5B3765] transition-opacity hover:opacity-90"
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#5B3765] text-white shadow-xs">
            <Shield className="h-4.5 w-4.5" />
          </span>
          <div className="leading-tight">
            <span className="block text-base font-bold tracking-tight text-[#5B3765]">
              Not Okay
            </span>
            <span className="block text-[10px] font-semibold uppercase tracking-widest text-[#9E6899]">
              Digital Safety Academy
            </span>
          </div>
        </Link>

        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {navLinks.map((item) => {
            const active =
              !item.href.includes("#") &&
              (pathname === item.href || pathname.startsWith(`${item.href}/`));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-[#F3CCDE]/75 font-semibold text-[#5B3765]"
                    : "text-[#38263D] hover:bg-[#F7EDF3] hover:text-[#5B3765]"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-2.5 md:flex">
          {player ? (
            <>
              <Link
                href={player.isGuest ? "/guest" : "/profile"}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  pathname === "/profile" || (player.isGuest && pathname === "/guest")
                    ? "border-[#5B3765] bg-[#5B3765] text-white"
                    : "border-[#EADCE7] bg-[#F7EDF3] text-[#5B3765] hover:bg-[#F3CCDE]/70"
                }`}
              >
                <User className="h-3.5 w-3.5" />
                <span>
                  {player.isGuest
                    ? "Guest Explorer"
                    : player.displayName || player.email || "Investigator"}
                </span>
              </Link>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-white px-3.5 py-2 text-xs font-semibold text-[#5B3765] transition-colors hover:bg-[#F7EDF3] disabled:opacity-60" />
            </>
          ) : localGuestPreview ? (
            <>
              <Link
                href="/guest"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D6A8C4] bg-[#F3CCDE]/55 px-3 py-1.5 text-xs font-semibold text-[#5B3765]"
              >
                <Eye className="h-3.5 w-3.5 text-[#9E6899]" />
                Guest Preview
              </Link>
              <ExitGuestButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-white px-3 py-2 text-xs font-semibold text-[#5B3765] hover:bg-[#F7EDF3]" />
              <Link
                href="/register"
                className="rounded-xl bg-[#5B3765] px-4 py-2 text-xs font-semibold text-white shadow-xs transition-colors hover:bg-[#9E6899]"
              >
                Create Account
              </Link>
            </>
          ) : (
            <>
              <GuestEntryButton
                label="Guest Mode"
                icon="none"
                className="rounded-xl px-3 py-2 text-xs font-semibold text-[#9E6899] transition-colors hover:bg-[#F7EDF3] hover:text-[#5B3765]"
              />
              <Link
                href="/login"
                className="rounded-xl px-3.5 py-2 text-sm font-medium text-[#5B3765] transition-colors hover:bg-[#F7EDF3]"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="rounded-xl bg-[#5B3765] px-4 py-2 text-sm font-semibold text-white shadow-xs transition-colors hover:bg-[#9E6899]"
              >
                Create Account
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label={mobileOpen ? "Close navigation menu" : "Open navigation menu"}
          aria-expanded={mobileOpen}
          className="inline-flex items-center justify-center rounded-xl border border-[#EADCE7] bg-[#FBF7FA] p-2.5 text-[#5B3765] hover:bg-[#F7EDF3] md:hidden"
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#EADCE7] bg-white px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-1.5">
            {navLinks.map((item) => {
              const active =
                !item.href.includes("#") &&
                (pathname === item.href || pathname.startsWith(`${item.href}/`));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                    active
                      ? "bg-[#F3CCDE]/75 font-semibold text-[#5B3765]"
                      : "text-[#38263D] hover:bg-[#F7EDF3]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
            {player && !player.isGuest && (
              <Link
                href="/profile"
                onClick={() => setMobileOpen(false)}
                className={`rounded-xl px-3.5 py-2.5 text-sm font-medium ${
                  pathname === "/profile"
                    ? "bg-[#F3CCDE]/75 font-semibold text-[#5B3765]"
                    : "text-[#38263D] hover:bg-[#F7EDF3]"
                }`}
              >
                Profile &amp; History
              </Link>
            )}
          </nav>

          <div className="mt-4 flex flex-col gap-2 border-t border-[#EADCE7] pt-4">
            {player ? (
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-medium text-[#5B3765]">
                  {player.isGuest
                    ? "Guest Explorer"
                    : player.displayName || player.email || "Investigator"}
                </span>
                <LogoutButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-3 py-1.5 text-xs font-semibold text-[#5B3765]" />
              </div>
            ) : localGuestPreview ? (
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ExitGuestButton className="inline-flex items-center gap-1.5 rounded-xl border border-[#EADCE7] bg-[#FBF7FA] px-3 py-2 text-xs font-semibold text-[#5B3765]" />
                <Link
                  href="/register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-xl bg-[#5B3765] px-4 py-2 text-xs font-semibold text-white"
                >
                  Create Account
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                <GuestEntryButton
                  label="Continue as Guest (Mission 01)"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-3 py-2.5 text-xs font-semibold text-[#5B3765]"
                />
                <div className="grid grid-cols-2 gap-2">
                  <Link
                    href="/login"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl border border-[#EADCE7] bg-white px-3 py-2.5 text-center text-sm font-medium text-[#5B3765]"
                  >
                    Sign In
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setMobileOpen(false)}
                    className="rounded-xl bg-[#5B3765] px-3 py-2.5 text-center text-sm font-semibold text-white"
                  >
                    Create Account
                  </Link>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
