import { Suspense } from "react";
import { RegisterForm } from "@/components/auth/RegisterForm";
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
    <main className="flex min-h-screen items-center justify-center bg-slate-950 px-4 py-12 text-slate-100">
      <Suspense
        fallback={
          <div className="text-sm text-slate-400">
            Loading registration form...
          </div>
        }
      >
        <RegisterContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
