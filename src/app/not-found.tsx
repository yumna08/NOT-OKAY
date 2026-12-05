import Link from "next/link";
import { ArrowLeft, Compass, ShieldAlert } from "lucide-react";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />

      <main className="flex flex-1 items-center justify-center px-4 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-[#EADCE7] bg-white p-8 text-center shadow-sm sm:p-10">
          <div className="mx-auto inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F3CCDE] text-[#5B3765]">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <p className="mt-4 text-xs font-bold uppercase tracking-widest text-[#9E6899]">
            404 · Page Not Found
          </p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-[#5B3765]">
            We couldn&apos;t find that page
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#817382]">
            The route you entered does not exist or may have moved. Return home
            or explore the Not Okay mission library.
          </p>

          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl bg-[#5B3765] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#9E6899]"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to Home
            </Link>
            <Link
              href="/cases"
              className="inline-flex items-center gap-2 rounded-xl border border-[#D6A8C4] bg-[#F7EDF3] px-5 py-2.5 text-sm font-semibold text-[#5B3765] transition-colors hover:bg-[#F3CCDE]"
            >
              <Compass className="h-4 w-4" />
              Explore Missions
            </Link>
          </div>
        </div>
      </main>

      <SiteFooter />
    </div>
  );
}
