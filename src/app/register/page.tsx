import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/RegisterForm";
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
  const nextPath = rawNext ? sanitizeRedirectPath(rawNext, "/dashboard") : null;
  return <RegisterForm nextPath={nextPath} />;
}

export default function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-[#FBF7FA] text-[#38263D]">
      <SiteHeader />
      <main className="flex flex-1 items-center justify-center px-4 py-12">
        <Suspense
          fallback={
            <div className="text-sm text-[#817382]">
              Loading registration form...
            </div>
          }
        >
          <RegisterContent searchParams={searchParams} />
        </Suspense>
      </main>
      <SiteFooter />
    </div>
  );
}
