"use client";

import { useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Eye } from "lucide-react";

const GUEST_PREVIEW_COOKIE = "not_okay_guest_preview";

export function enableLocalGuestPreviewCookie() {
  if (typeof document !== "undefined") {
    document.cookie = `${GUEST_PREVIEW_COOKIE}=1; path=/; max-age=86400; SameSite=Lax`;
  }
}

export function clearLocalGuestPreviewCookie() {
  if (typeof document !== "undefined") {
    document.cookie = `${GUEST_PREVIEW_COOKIE}=; path=/; max-age=0; SameSite=Lax`;
  }
}

export function GuestEntryButton({
  className = "",
  label = "Continue as Guest",
  icon = "eye",
  children,
}: {
  className?: string;
  label?: string;
  icon?: "eye" | "arrow" | "none";
  children?: ReactNode;
}) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleStartGuest() {
    if (loading) return;
    setLoading(true);

    try {
      const res = await fetch("/api/auth/guest", { method: "POST" });
      if (res.ok) {
        clearLocalGuestPreviewCookie();
        router.push("/dashboard");
        router.refresh();
        return;
      }

      // When Supabase anonymous sign-ins are disabled, route transparently to the
      // policy-scoped Local Guest Explorer Workspace (Mission 01 local preview).
      enableLocalGuestPreviewCookie();
      router.push("/guest");
      router.refresh();
    } catch {
      enableLocalGuestPreviewCookie();
      router.push("/guest");
      router.refresh();
    }
  }

  return (
    <button
      type="button"
      onClick={handleStartGuest}
      disabled={loading}
      className={className}
    >
      {children ?? (
        <>
          {icon === "eye" && <Eye className="h-4 w-4" />}
          <span>{loading ? "Opening guest preview..." : label}</span>
          {icon === "arrow" && <ArrowRight className="h-4 w-4" />}
        </>
      )}
    </button>
  );
}
