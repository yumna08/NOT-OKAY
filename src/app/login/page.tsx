import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { CyberPageShell } from "@/components/ui/CyberShell";
import { SiteFooter } from "@/components/ui/SiteFooter";
import { SiteHeader } from "@/components/ui/SiteHeader";
import { sanitizeRedirectPath } from "@/lib/auth/redirects";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to Not Okay.",
};

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const params = await searchParams;
  const rawNext = typeof params.next === "string" ? params.next : null;
  const nextPath = rawNext ? sanitizeRedirectPath(rawNext, "/cases") : null;
  const callbackError =
    typeof params.error === "string" ? params.error : null;

  return <LoginForm nextPath={nextPath} callbackError={callbackError} />;
}

export default function LoginPage({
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
              Initializing sign-in terminal...
            </div>
          }
        >
          <LoginContent searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </CyberPageShell>
  );
}
