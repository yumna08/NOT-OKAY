import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, ArrowLeft, Database, ShieldCheck } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { CornerBrackets, CyberPageShell } from "@/components/ui/CyberShell";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { getAllMissions } from "@/features/echo/services/scenario.service";
import { getAuthContext } from "@/lib/auth/session";

function AdminLoadingFallback() {
  return (
    <CyberPageShell>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="space-y-3 text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-[#D6A8C4] border-t-transparent" />
          <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
            Verifying administrator access...
          </p>
        </div>
      </main>
      <SiteFooter />
    </CyberPageShell>
  );
}

async function AdminContent() {
  let ctx: Awaited<ReturnType<typeof getAuthContext>> | null = null;
  let loadError: string | null = null;

  try {
    ctx = await getAuthContext();
  } catch {
    loadError = "Unable to verify administrator session right now.";
  }

  if (loadError) {
    return (
      <CyberPageShell>
        <SiteHeader />
        <main className="flex-1 px-4 py-12">
          <div className="relative mx-auto max-w-xl rounded-2xl border border-rose-400/45 bg-[#211629]/95 p-6">
            <CornerBrackets size="h-3 w-3" />
            <div className="flex items-start gap-3 text-rose-300">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <h1 className="text-lg font-semibold text-[#FBF7FA]">
                  Admin Access Check Failed
                </h1>
                <p className="mt-1 text-xs text-rose-200">{loadError}</p>
              </div>
            </div>
            <div className="mt-5 flex gap-3">
              <Link
                href="/login?next=/admin"
                className="rounded-lg border border-[#D6A8C4]/45 bg-gradient-to-r from-[#5B3765] to-[#9E6899] px-4 py-2 font-mono text-xs font-semibold uppercase tracking-[0.12em] text-[#FBF7FA]"
              >
                Sign In
              </Link>
            </div>
          </div>
        </main>
        <SiteFooter />
      </CyberPageShell>
    );
  }

  if (!ctx || !ctx.isAuthenticated) {
    redirect("/login?next=/admin");
  }

  if (ctx.player.isGuest || ctx.player.role !== "admin") {
    redirect("/dashboard");
  }

  const missions = getAllMissions();

  return (
    <CyberPageShell>
      <SiteHeader />
      <main className="flex-1 px-4 py-10 sm:px-6">
        <div className="mx-auto max-w-5xl space-y-6">
          <header className="relative flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-[#63476A]/80 bg-[#211629]/95 p-6 shadow-[0_0_40px_rgba(91,55,101,0.2)]">
            <CornerBrackets />
            <div>
              <span className="inline-flex items-center gap-1.5 rounded border border-emerald-400/45 bg-emerald-950/60 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-emerald-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified DB Administrator
              </span>
              <h1 className="mt-2.5 text-2xl font-bold tracking-tight text-[#FBF7FA]">
                Admin Console
              </h1>
              <p className="mt-1 text-xs text-[#B7A6B8]">
                Signed in as{" "}
                <span className="text-[#F3CCDE]">
                  {ctx.player.displayName || ctx.player.email}
                </span>{" "}
                (ID: <code className="text-[#D6A8C4]">{ctx.player.id}</code>)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Link
                href="/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] hover:border-[#BA88AE] hover:bg-[#2D1D35]"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Player Dashboard
              </Link>
              <LogoutButton className="inline-flex items-center gap-1.5 rounded-lg border border-[#63476A] bg-[#160F1D] px-3.5 py-2 font-mono text-[11px] uppercase tracking-[0.12em] text-[#B7A6B8] hover:border-[#BA88AE] hover:text-[#FBF7FA]" />
            </div>
          </header>

          <section className="relative rounded-2xl border border-[#63476A]/75 bg-[#211629]/90 p-6">
            <CornerBrackets size="h-3 w-3" />
            <div className="flex items-center gap-2 font-mono text-xs font-semibold uppercase tracking-[0.16em] text-[#F3CCDE]">
              <Database className="h-4 w-4 text-[#BA88AE]" />
              Registered Case Catalog ({missions.length} Scenarios)
            </div>
            <p className="mt-1.5 text-xs text-[#B7A6B8]">
              Authorization verified strictly from the PostgreSQL{" "}
              <code className="text-[#D6A8C4]">player_profiles.role</code>{" "}
              column and{" "}
              <code className="text-[#D6A8C4]">requireAdmin()</code> on admin
              APIs.
            </p>

            <div className="mt-4 divide-y divide-[#63476A]/45 rounded-xl border border-[#63476A]/65 bg-[#160F1D]/85">
              {missions.map((mission) => (
                <div
                  key={mission.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#FBF7FA]">
                      {mission.title}
                    </span>{" "}
                    <span className="font-mono text-[11px] text-[#BA88AE]">
                      ({mission.id})
                    </span>
                  </div>
                  <div className="font-mono text-[11px] uppercase tracking-wider text-[#B7A6B8]">
                    {mission.clues.length} clues · {mission.difficulty}
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </CyberPageShell>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <AdminContent />
    </Suspense>
  );
}
