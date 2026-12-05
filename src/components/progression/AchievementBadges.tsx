"use client";

import { Award, CheckCircle2, Lock, Sparkles } from "lucide-react";
import type { PlayerAchievementItem } from "@/types/progression";

export function AchievementUnlockBanner({
  achievements,
}: {
  achievements: readonly PlayerAchievementItem[];
}) {
  if (achievements.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-2xl border border-amber-400/45 bg-amber-500/10 p-4 text-amber-100"
    >
      <p className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-amber-300">
        <Sparkles className="h-4 w-4" />
        Achievement{achievements.length > 1 ? "s" : ""} Unlocked!
      </p>
      <ul className="mt-2.5 space-y-2">
        {achievements.map((item) => (
          <li
            key={item.code}
            className="flex items-start gap-2.5 rounded-xl border border-amber-400/25 bg-[#160F1D]/85 px-3 py-2 text-xs"
          >
            <Award className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
            <div>
              <p className="font-semibold text-white">{item.title}</p>
              <p className="mt-0.5 text-slate-300">{item.description}</p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function AchievementCatalogGrid({
  achievements,
}: {
  achievements: readonly PlayerAchievementItem[];
}) {
  const unlockedCount = achievements.filter((a) => a.unlocked).length;

  return (
    <section aria-labelledby="achievements-heading" className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3
          id="achievements-heading"
          className="flex items-center gap-2 text-sm font-semibold text-white"
        >
          <Award className="h-4 w-4 text-amber-300" />
          Milestones &amp; Achievements
        </h3>
        <span className="text-xs font-medium text-slate-400">
          {unlockedCount} / {achievements.length} Unlocked
        </span>
      </div>

      <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {achievements.map((item) => (
          <div
            key={item.code}
            className={`rounded-xl border p-3.5 transition-colors ${
              item.unlocked
                ? "border-emerald-400/45 bg-emerald-950/45"
                : "border-[#63476A]/55 bg-[#160F1D]/75 opacity-80"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2">
                {item.unlocked ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0 text-slate-500" />
                )}
                <p className="text-xs font-semibold text-white">{item.title}</p>
              </div>
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${
                  item.unlocked
                    ? "bg-emerald-500/20 text-emerald-200"
                    : "bg-slate-800 text-slate-400"
                }`}
              >
                {item.unlocked ? "Unlocked" : item.category}
              </span>
            </div>

            <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
              {item.description}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}
