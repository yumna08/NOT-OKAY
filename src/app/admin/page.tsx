import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AlertCircle, ArrowLeft, Database, ShieldCheck } from "lucide-react";
import { LogoutButton } from "@/components/auth/LogoutButton";
import { getAllMissions } from "@/features/echo/services/scenario.service";
import { getAuthContext } from "@/lib/auth/session";

function AdminLoadingFallback() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-950 px-4 text-slate-300">
      <p className="text-sm font-medium">Verifying administrator access...</p>
    </div>
  );
}

async function AdminContent() {
  let ctx: Awaited<ReturnType<typeof getAuthContext>> | null = null;
  let loadError: string | null = null;

  try {
    ctx = await getAuthContext();
  } catch (err) {
    loadError =
      err instanceof Error
        ? err.message
        : "Unable to verify administrator session.";
  }

  if (loadError) {
    return (
      <main className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100">
        <div className="mx-auto max-w-xl rounded-2xl border border-rose-500/40 bg-slate-900 p-6">
          <div className="flex items-start gap-3 text-rose-300">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <h1 className="text-lg font-semibold text-white">
                Admin Access Check Failed
              </h1>
              <p className="mt-1 text-xs text-rose-200">{loadError}</p>
            </div>
          </div>
          <div className="mt-4 flex gap-3">
            <Link
              href="/login?next=/admin"
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white"
            >
              Sign In
            </Link>
          </div>
        </div>
      </main>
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
    <main className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100 sm:px-6">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-slate-900/90 p-6">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-200">
              <ShieldCheck className="h-3.5 w-3.5" />
              Verified DB Administrator
            </span>
            <h1 className="mt-2 text-2xl font-semibold text-white">
              Admin Console
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Signed in as {ctx.player.displayName || ctx.player.email} (ID:{" "}
              <code className="text-slate-300">{ctx.player.id}</code>)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Player Dashboard
            </Link>
            <LogoutButton />
          </div>
        </header>

        <section className="rounded-2xl border border-slate-800 bg-slate-900/75 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Database className="h-4 w-4 text-violet-300" />
            Registered Case Catalog ({missions.length} Scenarios)
          </div>
          <p className="mt-1 text-xs text-slate-400">
            Authorization verified strictly from the PostgreSQL{" "}
            <code>player_profiles.role</code> column and{" "}
            <code>requireAdmin()</code> on admin APIs.
          </p>

          <div className="mt-4 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-950/60">
            {missions.map((mission) => (
              <div
                key={mission.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div>
                  <span className="font-semibold text-white">
                    {mission.title}
                  </span>{" "}
                  <span className="text-slate-500">({mission.id})</span>
                </div>
                <div className="text-slate-400">
                  {mission.clues.length} clues &middot; {mission.difficulty}
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </main>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={<AdminLoadingFallback />}>
      <AdminContent />
    </Suspense>
  );
}
