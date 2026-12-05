"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LockOpen } from "lucide-react";
import type { ApiResponse } from "@/types/api";

export function UnlockMissionButton({ missionId }: { missionId: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleUnlock() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/missions/${missionId}/unlock`, {
        method: "POST",
      });
      const json = (await res.json()) as ApiResponse<{
        missionId: string;
        status: string;
      }>;
      if (!res.ok || json.error) {
        setError(json.error?.message ?? "Unable to unlock mission.");
        setLoading(false);
        return;
      }
      router.refresh();
    } catch {
      setError("Network error unlocking mission.");
      setLoading(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <button
        type="button"
        onClick={handleUnlock}
        disabled={loading}
        className="inline-flex items-center gap-1.5 rounded-lg border border-[#D6A8C4]/45 bg-[#2D1D35] px-3.5 py-2 font-mono text-[11px] font-semibold uppercase tracking-[0.12em] text-[#F3CCDE] transition-colors hover:border-[#D6A8C4] hover:bg-[#5B3765] disabled:opacity-60"
      >
        <LockOpen className="h-3.5 w-3.5" />
        {loading ? "Checking..." : "Unlock Mission"}
      </button>
      {error && <p className="text-xs text-rose-300">{error}</p>}
    </div>
  );
}
