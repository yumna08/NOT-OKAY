"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { clearLocalGuestPreviewCookie } from "./GuestEntryButton";

export function ExitGuestButton({
  hasSupabaseAnonSession = false,
  className = "",
  label = "Exit Guest Mode",
}: {
  hasSupabaseAnonSession?: boolean;
  className?: string;
  label?: string;
}) {
  const router = useRouter();
  const [exiting, setExiting] = useState(false);

  async function handleExit() {
    if (exiting) return;
    setExiting(true);
    clearLocalGuestPreviewCookie();

    if (hasSupabaseAnonSession) {
      await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    }

    router.push("/");
    router.refresh();
  }

  return (
    <button
      type="button"
      onClick={handleExit}
      disabled={exiting}
      className={className}
    >
      <LogOut className="h-3.5 w-3.5" />
      <span>{exiting ? "Exiting..." : label}</span>
    </button>
  );
}
