import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Shield } from "lucide-react";
import { getAuthContext } from "@/lib/auth/session";
import { SiteNavbarClient, type NavbarPlayerSummary } from "./SiteNavbar";

function SiteNavbarSkeleton() {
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
        <div className="hidden items-center gap-6 text-sm font-medium text-[#38263D] md:flex">
          <Link href="/#about">About</Link>
          <Link href="/cases">Missions</Link>
          <Link href="/resources">Resources</Link>
        </div>
      </div>
    </header>
  );
}

async function SiteHeaderResolved() {
  let player: NavbarPlayerSummary | null = null;
  let localGuestPreview = false;

  try {
    const ctx = await getAuthContext();
    if (ctx.isAuthenticated) {
      player = {
        displayName: ctx.player.displayName,
        email: ctx.player.email,
        isGuest: ctx.player.isGuest,
      };
    }
  } catch {
    player = null;
  }

  if (!player) {
    const cookieStore = await cookies();
    localGuestPreview = cookieStore.get("not_okay_guest_preview")?.value === "1";
  }

  return (
    <SiteNavbarClient player={player} localGuestPreview={localGuestPreview} />
  );
}

export function SiteHeader() {
  return (
    <Suspense fallback={<SiteNavbarSkeleton />}>
      <SiteHeaderResolved />
    </Suspense>
  );
}
