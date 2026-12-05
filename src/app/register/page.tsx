import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/RegisterForm";
import { CyberPageShell } from "@/components/ui/CyberShell";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";

async function RegisterContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : null;
  const nextPath = rawNext ? sanitizeRedirectPath(rawNext, "/cases") : null;
  return <RegisterForm nextPath={nextPath} />;
}

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <CyberPageShell>
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense
          fallback={
            <div className="font-mono text-xs uppercase tracking-[0.16em] text-[#BA88AE]">
              Initializing registration terminal...
            </div>
          }
        >
          <RegisterContent searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </CyberPageShell>
  );
}
