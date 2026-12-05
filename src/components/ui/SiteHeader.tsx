import { Suspense } from "react";
import { cookies } from "next/headers";
import Link from "next/link";
import { Shield } from "lucide-react";
import { getAuthContext } from "@/lib/auth/session";
import { SiteNavbarClient, type NavbarPlayerSummary } from "./SiteNavbar";

function SiteNavbarSkeleton() {
  return (
    <header className="sticky top-0 z-40 border-b border-[#63476A]/65 bg-[#160F1D]/92 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2.5 text-[#FBF7FA] transition-opacity hover:opacity-90"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#D6A8C4]/45 bg-[#2D1D35] text-[#F3CCDE] shadow-[0_0_16px_rgba(214,168,196,0.18)]">
            <Shield className="h-4 w-4" />
          </span>
          <span className="font-mono text-sm font-bold tracking-[0.22em] text-[#FBF7FA]">
            NOT OKAY
          </span>
        </Link>
        <div className="hidden items-center gap-2 font-mono text-[11px] uppercase tracking-[0.14em] text-[#B7A6B8] md:flex">
          <Link href="/cases" className="px-3 py-1 hover:text-[#FBF7FA]">
            Missions
          </Link>
          <Link href="/resources" className="px-3 py-1 hover:text-[#FBF7FA]">
            Resources
          </Link>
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
